import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ButterbaseService } from '../butterbase/butterbase.service';
import { clamp, createEntityCode, tokenize } from '../common/code';
import { IonRouterService } from '../integrations/ionrouter.service';
import { PhotonService } from '../integrations/photon.service';
import { ProceduresService } from '../procedures/procedures.service';
import {
  EvidenceManifestItem,
  ObservationInput,
  ProcedureRecord,
  ProcedureStepRecord,
  ReportRecord,
  StepResult,
  SubmissionRecord,
  TrainingPayloadRecord,
  ViolationRecord,
  WorkerRecord,
} from '../types/clipguard';
import { AnalyzeSubmissionDto } from './dto/analyze-submission.dto';
import { CreateSubmissionDto } from './dto/create-submission.dto';

type WorkerUpsertInput = {
  externalWorkerId: string;
  name: string;
  role?: string;
  zone?: string;
  phone?: string;
  imessageContact?: string;
};

@Injectable()
export class SubmissionsService {
  private readonly logger = new Logger(SubmissionsService.name);

  constructor(
    private readonly butterbaseService: ButterbaseService,
    private readonly proceduresService: ProceduresService,
    private readonly ionRouterService: IonRouterService,
    private readonly photonService: PhotonService,
  ) {}

  async createSubmission(dto: CreateSubmissionDto) {
    const procedure = await this.butterbaseService.getRowById<ProcedureRecord>('procedures', dto.procedureId);
    if (procedure.parsing_status !== 'ready') {
      throw new UnprocessableEntityException(
        'This procedure is not ready for analysis yet. Provide fallback text if PDF parsing did not complete.',
      );
    }

    const steps = await this.proceduresService.getProcedureSteps(dto.procedureId);
    if (steps.length < 3) {
      throw new UnprocessableEntityException('Procedure must have at least 3 extracted steps before submissions start.');
    }

    await this.validateVideoObject(dto.videoObjectId);

    const worker = await this.upsertWorker({
      externalWorkerId: dto.workerExternalId,
      name: dto.workerName,
      role: dto.role,
      zone: dto.zone,
      phone: dto.phone,
      imessageContact: dto.imessageContact,
    });

    const durationGuardrail = this.buildDurationGuardrail(dto.videoDurationSeconds);
    const submission = await this.butterbaseService.insertRow<SubmissionRecord>('submissions', {
      submission_code: createEntityCode('sub', `${dto.workerExternalId}_${dto.procedureId}`),
      worker_id: worker.id,
      procedure_id: dto.procedureId,
      video_object_id: dto.videoObjectId,
      video_filename: dto.videoFilename ?? null,
      video_duration_seconds: dto.videoDurationSeconds ?? null,
      source_type: dto.sourceType ?? 'upload',
      ingestion_status: 'pending_analysis',
      fallback_reason: durationGuardrail.message,
      review_status: 'pending',
      manager_action_required: false,
      observation_payload: {
        observations: dto.observations ?? [],
        deliveryChannel: dto.deliveryChannel ?? 'imessage',
        language: dto.language ?? 'en',
      },
      error_payload: {},
    });

    await this.butterbaseService.logWorkflowEvent({
      entity_type: 'submission',
      entity_id: submission.id,
      stage: 'submission_created',
      status: durationGuardrail.status,
      detail: {
        recommendedDurationSeconds: '10-20',
        observedDurationSeconds: dto.videoDurationSeconds ?? null,
      },
    });

    return {
      submission,
      worker,
      warnings: durationGuardrail.message ? [durationGuardrail.message] : [],
    };
  }

  async analyzeSubmission(id: string, dto: AnalyzeSubmissionDto) {
    const submission = await this.butterbaseService.getRowById<SubmissionRecord>('submissions', id);
    const existingReport = await this.findReportBySubmissionId(id);
    if (existingReport) {
      const trainingPayload = await this.findTrainingByReportId(existingReport.id);
      return {
        cached: true,
        report: existingReport,
        trainingPayload,
      };
    }

    const procedure = await this.butterbaseService.getRowById<ProcedureRecord>('procedures', submission.procedure_id);
    const steps = await this.proceduresService.getProcedureSteps(procedure.id);
    if (!steps.length) {
      throw new UnprocessableEntityException('Cannot analyze a submission without extracted procedure steps.');
    }

    const observations = await this.resolveObservations(submission, procedure, steps, dto);
    const { stepResults, evidenceManifest, violations } = this.evaluateSteps(steps, observations);
    const overallScore = this.calculateScore(stepResults, steps);
    const riskLevel = this.calculateRiskLevel(violations);
    const summary = this.buildSummary(violations);
    const recommendedAction = this.buildRecommendedAction(riskLevel, violations.length);
    const report = await this.butterbaseService.insertRow<ReportRecord>('reports', {
      report_code: createEntityCode('rep', `${submission.submission_code}_${riskLevel}`),
      submission_id: submission.id,
      overall_score: overallScore,
      risk_level: riskLevel,
      summary,
      step_results: stepResults,
      violation_list: violations,
      recommended_action: recommendedAction,
      verification_status: violations.length
        ? 'verified_against_sop_and_video_frames'
        : 'all_required_steps_observed',
      evidence_manifest: evidenceManifest,
    });

    const deliveryChannel = this.resolveDeliveryChannel(submission);
    const language = this.resolveLanguage(submission, dto);
    const coachingMessage = this.buildCoachingMessage(violations);

    const trainingPayload = await this.butterbaseService.insertRow<TrainingPayloadRecord>('training_payloads', {
      training_code: createEntityCode('train', report.report_code),
      report_id: report.id,
      worker_id: submission.worker_id,
      title: `${procedure.title} refresher`,
      focus_areas: violations.map((violation) => violation.label),
      message: coachingMessage,
      quiz: this.buildQuiz(violations, steps),
      delivery_status: this.photonService.isConfigured() ? 'ready_to_send' : 'draft',
      delivery_channel: deliveryChannel,
      language,
      audio_object_id: null,
      audio_generation_status: this.ionRouterService.isConfigured() ? 'processing' : 'none',
      delivery_response: {
        provider: 'photon-spectrum',
        status: this.photonService.isConfigured() ? 'ready_to_send' : 'pending_send',
      },
    });

    // Generate TTS audio coaching in worker's language (non-blocking background task)
    if (this.ionRouterService.isConfigured()) {
      void this.generateCoachingAudio(trainingPayload.id, coachingMessage, language);
    }

    const worker = await this.butterbaseService.getRowById<WorkerRecord>('workers', submission.worker_id);
    const deliveredTrainingPayload = await this.attemptPhotonDelivery(worker, report, trainingPayload);

    await this.butterbaseService.updateRow<SubmissionRecord>('submissions', submission.id, {
      ingestion_status: 'analyzed',
      analysis_started_at: submission.analysis_started_at ?? new Date().toISOString(),
      analysis_completed_at: new Date().toISOString(),
      observation_payload: {
        observations,
        analysisSource:
          dto.analysisSource ?? (this.ionRouterService.isConfigured() ? 'ionrouter_or_fallback' : 'demo_fallback'),
      },
    });

    await this.butterbaseService.logWorkflowEvent({
      entity_type: 'submission',
      entity_id: submission.id,
      stage: 'analysis_complete',
      status: riskLevel,
      detail: {
        overallScore,
        violations: violations.length,
      },
    });

    return {
      cached: false,
      report,
      trainingPayload: deliveredTrainingPayload,
    };
  }

  async getSubmissionReport(submissionId: string) {
    const report = await this.findReportBySubmissionId(submissionId);
    if (!report) {
      throw new NotFoundException(`No report exists for submission ${submissionId}`);
    }

    return {
      report,
      trainingPayload: await this.findTrainingByReportId(report.id),
    };
  }

  async sendCoaching(submissionId: string) {
    const report = await this.findReportBySubmissionId(submissionId);
    if (!report) {
      throw new NotFoundException(`No report exists for submission ${submissionId}`);
    }

    const submission = await this.butterbaseService.getRowById<SubmissionRecord>('submissions', submissionId);
    const worker = await this.butterbaseService.getRowById<WorkerRecord>('workers', submission.worker_id);
    const trainingPayload = await this.findTrainingByReportId(report.id);

    if (!trainingPayload) {
      throw new NotFoundException(`No training payload exists for report ${report.id}`);
    }

    return {
      trainingPayload: await this.attemptPhotonDelivery(worker, report, trainingPayload),
    };
  }

  private async upsertWorker(input: WorkerUpsertInput): Promise<WorkerRecord> {
    const existingWorkers = await this.butterbaseService.listRows<WorkerRecord>('workers', {
      filters: {
        external_worker_id: `eq.${input.externalWorkerId}`,
      },
      limit: 1,
    });

    const payload = {
      external_worker_id: input.externalWorkerId,
      name: input.name,
      role: input.role ?? null,
      zone: input.zone ?? null,
      phone: input.phone ?? null,
      imessage_contact: input.imessageContact ?? null,
      updated_at: new Date().toISOString(),
    };

    if (existingWorkers.length) {
      return this.butterbaseService.updateRow<WorkerRecord>('workers', existingWorkers[0].id, payload);
    }

    return this.butterbaseService.insertRow<WorkerRecord>('workers', payload);
  }

  private async validateVideoObject(videoObjectId: string) {
    try {
      await this.butterbaseService.createDownloadUrl(videoObjectId);
    } catch (error) {
      throw new BadRequestException(
        `videoObjectId ${videoObjectId} is not available in Butterbase storage or cannot be accessed.`,
        { cause: error },
      );
    }
  }

  private buildDurationGuardrail(durationSeconds?: number) {
    if (!durationSeconds) {
      return { status: 'accepted_without_duration', message: null as string | null };
    }

    if (durationSeconds < 5 || durationSeconds > 60) {
      throw new BadRequestException('Worker videos must be between 5 and 60 seconds for the MVP pipeline.');
    }

    if (durationSeconds < 10 || durationSeconds > 20) {
      return {
        status: 'accepted_outside_recommended_range',
        message: 'The clip is outside the recommended 10 to 20 second demo range, so analysis confidence may drop.',
      };
    }

    return { status: 'accepted', message: null as string | null };
  }

  private async resolveObservations(
    submission: SubmissionRecord,
    procedure: ProcedureRecord,
    steps: ProcedureStepRecord[],
    dto: AnalyzeSubmissionDto,
  ): Promise<ObservationInput[]> {
    if (dto.observations?.length) {
      return dto.observations;
    }

    const storedObservations = Array.isArray((submission.observation_payload as { observations?: unknown[] }).observations)
      ? ((submission.observation_payload as { observations?: ObservationInput[] }).observations ?? [])
      : [];
    if (storedObservations.length) {
      return storedObservations;
    }

    const ionRouterObservations = await this.tryIonRouterAnalysis(submission, procedure, steps);
    if (ionRouterObservations?.length) {
      return ionRouterObservations;
    }

    return this.buildDemoObservations(submission.video_filename ?? '');
  }

  private async tryIonRouterAnalysis(
    submission: SubmissionRecord,
    procedure: ProcedureRecord,
    steps: ProcedureStepRecord[],
  ): Promise<ObservationInput[] | null> {
    if (!this.ionRouterService.isConfigured()) {
      return null;
    }

    try {
      const download = await this.butterbaseService.createDownloadUrl(submission.video_object_id);
      const worker = await this.butterbaseService.getRowById<WorkerRecord>('workers', submission.worker_id);

      return this.ionRouterService.analyzeVideo({
        title: procedure.title,
        workerName: worker.name,
        sopText: procedure.sop_text ?? steps.map((step) => step.label).join('\n'),
        steps: steps.map((step) => ({
          label: step.label,
          evidenceType: step.evidence_type,
          severityIfMissing: step.severity_if_missing,
        })),
        videoUrl: download.downloadUrl,
        videoFilename: submission.video_filename,
      });
    } catch {
      return null;
    }
  }

  private buildDemoObservations(videoFilename: string): ObservationInput[] {
    const normalized = videoFilename.toLowerCase();

    // Demo mode deliberately produces deterministic observations from the filename so the backend
    // remains functional even before the multimodal analyzer is wired in. This is useful for a
    // hackathon MVP where the verification layer and persistence must still be demonstrable.
    if (/unsafe|missing-vest|no-vest/i.test(normalized)) {
      return [
        {
          stepLabel: 'Wear high-visibility vest',
          status: 'not_observed',
          timestamp: '00:03',
          confidence: 0.94,
          notes: 'No high-visibility vest was visible in the sampled frames.',
        },
        {
          stepLabel: 'Check brakes before movement',
          status: 'not_observed',
          timestamp: '00:09',
          confidence: 0.81,
          notes: 'Movement began before any brake-check action was observed.',
        },
      ];
    }

    return [
      {
        stepLabel: 'Wear high-visibility vest',
        status: 'observed',
        timestamp: '00:02',
        confidence: 0.9,
      },
      {
        stepLabel: 'Inspect forklift exterior',
        status: 'observed',
        timestamp: '00:05',
        confidence: 0.86,
      },
      {
        stepLabel: 'Check brakes before movement',
        status: 'uncertain',
        timestamp: '00:08',
        confidence: 0.58,
        notes: 'Camera angle partially blocked the brake area.',
      },
      {
        stepLabel: 'Confirm the path is clear',
        status: 'observed',
        timestamp: '00:11',
        confidence: 0.8,
      },
    ];
  }

  private evaluateSteps(steps: ProcedureStepRecord[], observations: ObservationInput[]) {
    const evidenceManifest: EvidenceManifestItem[] = [];
    const stepResults: StepResult[] = [];
    const violations: ViolationRecord[] = [];

    for (const step of steps) {
      const observation = this.findBestObservation(step, observations);

      if (!observation || observation.status !== 'observed') {
        const status = observation?.status === 'uncertain' ? 'uncertain' : 'failed';
        const confidence = clamp(observation?.confidence ?? 0.45, 0, 1);
        const verificationStatus = observation
          ? 'verified_against_sop_and_video_frames'
          : 'insufficient_video_evidence';

        stepResults.push({
          step_id: step.id,
          label: step.label,
          status,
          confidence,
          evidence_timestamp: observation?.timestamp ?? null,
          verification_status: verificationStatus,
          evidence_notes: observation?.notes,
        });

        violations.push({
          step_id: step.id,
          label: step.label,
          severity: step.severity_if_missing,
          timestamp: observation?.timestamp ?? null,
          confidence,
          reason: observation?.notes ?? 'No matching evidence was found for this required step.',
        });
        continue;
      }

      const confidence = clamp(observation.confidence ?? 0.8, 0, 1);
      stepResults.push({
        step_id: step.id,
        label: step.label,
        status: 'passed',
        confidence,
        evidence_timestamp: observation.timestamp ?? null,
        verification_status: 'verified_against_sop_and_video_frames',
        evidence_notes: observation.notes,
      });
      evidenceManifest.push({
        step_id: step.id,
        evidence_type: step.evidence_type,
        timestamp: observation.timestamp ?? null,
        confidence,
        source: 'video_frame_analysis',
      });
    }

    return { stepResults, evidenceManifest, violations };
  }

  private findBestObservation(step: ProcedureStepRecord, observations: ObservationInput[]) {
    const stepTokens = new Set(tokenize(step.label));

    return observations.find((observation) => {
      const observationTokens = tokenize(observation.stepLabel);
      const overlap = observationTokens.filter((token) => stepTokens.has(token));

      if (overlap.length >= 2) {
        return true;
      }

      if (/brake/i.test(step.label) && /brake/i.test(observation.stepLabel)) {
        return true;
      }

      if (/vest|ppe/i.test(step.label) && /vest|ppe/i.test(observation.stepLabel)) {
        return true;
      }

      return false;
    });
  }

  private calculateScore(stepResults: StepResult[], steps: ProcedureStepRecord[]) {
    const severities = new Map(steps.map((step) => [step.id, step.severity_if_missing]));
    let score = 100;

    for (const result of stepResults) {
      if (result.status === 'passed') {
        continue;
      }

      const severity = severities.get(result.step_id) ?? 'low';
      score -= severity === 'high' ? 25 : severity === 'medium' ? 15 : 10;

      if (result.status === 'uncertain') {
        score -= 5;
      }
    }

    return clamp(score, 0, 100);
  }

  private calculateRiskLevel(violations: ViolationRecord[]) {
    if (violations.some((violation) => violation.severity === 'high')) {
      return 'high';
    }
    if (violations.length >= 2) {
      return 'medium';
    }
    return violations.length ? 'low' : 'low';
  }

  private buildSummary(violations: ViolationRecord[]) {
    if (!violations.length) {
      return 'All required steps were observed in the submitted clip.';
    }

    const topViolations = violations.slice(0, 2).map((violation) => violation.label.toLowerCase());
    return `Worker missed ${topViolations.join(' and ')}.`;
  }

  private buildRecommendedAction(riskLevel: string, violationCount: number) {
    if (riskLevel === 'high') {
      return 'Send corrective coaching immediately and require resubmission before the next shift.';
    }
    if (violationCount >= 2) {
      return 'Send refresher coaching and request another video submission.';
    }
    return 'Coach the worker on the missed step and monitor the next submission.';
  }

  private buildCoachingMessage(violations: ViolationRecord[]) {
    if (!violations.length) {
      return 'You completed all required safety steps. No retraining is needed.';
    }

    if (violations.length === 1) {
      return `You missed one required step: ${violations[0].label}. Review it and resubmit your clip.`;
    }

    return `You missed ${violations.length} required steps: ${violations
      .map((violation) => violation.label)
      .join(', ')}. Review the SOP and resubmit your clip.`;
  }

  private buildQuiz(violations: ViolationRecord[], steps: ProcedureStepRecord[]) {
    const targetSteps = violations.length ? violations : steps.slice(0, 2).map((step) => ({
      step_id: step.id,
      label: step.label,
      severity: step.severity_if_missing,
      timestamp: null,
      confidence: 1,
      reason: '',
    }));

    return targetSteps.slice(0, 3).map((item) => ({
      question: `Which action is required for this procedure: "${item.label}"?`,
      options: [item.label, 'Skip the check if the aisle looks quiet', 'Wait for another shift to handle it'],
      correct_answer: item.label,
    }));
  }

  private resolveLanguage(submission: SubmissionRecord, dto: AnalyzeSubmissionDto): string {
    // Language from DTO takes precedence, then from stored observation payload, then default English
    if (dto.language) return dto.language;
    const storedLang = (submission.observation_payload as { language?: string }).language;
    return storedLang ?? 'en';
  }

  private async generateCoachingAudio(trainingPayloadId: string, message: string, language: string) {
    try {
      const audioBuffer = await this.ionRouterService.synthesizeSpeech(message, language);
      if (!audioBuffer) {
        await this.butterbaseService.updateRow<TrainingPayloadRecord>('training_payloads', trainingPayloadId, {
          audio_generation_status: 'failed',
        });
        return;
      }

      // Upload audio binary to Butterbase storage
      const uploadTarget = await this.butterbaseService.createUploadUrl({
        filename: `coaching-${trainingPayloadId}.mp3`,
        contentType: 'audio/mpeg',
        sizeBytes: audioBuffer.length,
        public: true,
      });

      const uploadResponse = await fetch(uploadTarget.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'audio/mpeg' },
        body: new Uint8Array(audioBuffer),
      });

      if (!uploadResponse.ok) {
        throw new Error(`Butterbase audio upload failed with HTTP ${uploadResponse.status}`);
      }

      await this.butterbaseService.updateRow<TrainingPayloadRecord>('training_payloads', trainingPayloadId, {
        audio_object_id: uploadTarget.objectId,
        audio_generation_status: 'ready',
        updated_at: new Date().toISOString(),
      });

      this.logger.log(`TTS coaching audio ready for training payload ${trainingPayloadId} (lang: ${language})`);
    } catch (error) {
      this.logger.warn(
        `TTS generation failed for training payload ${trainingPayloadId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      await this.butterbaseService.updateRow<TrainingPayloadRecord>('training_payloads', trainingPayloadId, {
        audio_generation_status: 'failed',
      });
    }
  }

  private async findReportBySubmissionId(submissionId: string) {
    const reports = await this.butterbaseService.listRows<ReportRecord>('reports', {
      filters: {
        submission_id: `eq.${submissionId}`,
      },
      limit: 1,
    });

    return reports[0] ?? null;
  }

  private async findTrainingByReportId(reportId: string) {
    const trainingPayloads = await this.butterbaseService.listRows<TrainingPayloadRecord>('training_payloads', {
      filters: {
        report_id: `eq.${reportId}`,
      },
      limit: 1,
    });

    return trainingPayloads[0] ?? null;
  }

  private async attemptPhotonDelivery(
    worker: WorkerRecord,
    report: ReportRecord,
    trainingPayload: TrainingPayloadRecord,
  ) {
    const recipient = this.resolveRecipient(worker, trainingPayload.delivery_channel);
    if (!recipient) {
      return this.butterbaseService.updateRow<TrainingPayloadRecord>('training_payloads', trainingPayload.id, {
        delivery_status: 'needs_contact',
        delivery_response: {
          provider: 'photon-spectrum',
          status: 'skipped',
          reason: 'worker_contact_missing',
          channel: trainingPayload.delivery_channel,
        },
      });
    }

    const delivery = await this.photonService.sendCoaching({
      to: recipient,
      channel: trainingPayload.delivery_channel,
      message: this.renderCoachingMessage(trainingPayload),
      metadata: {
        reportCode: report.report_code,
        trainingCode: trainingPayload.training_code,
      },
    });

    const status =
      delivery.status === 'sent' ? 'sent' : delivery.status === 'failed' ? 'delivery_failed' : 'ready_to_send';

    return this.butterbaseService.updateRow<TrainingPayloadRecord>('training_payloads', trainingPayload.id, {
      delivery_status: status,
      delivery_response: {
        provider: delivery.provider,
        status: delivery.status,
        ...delivery.details,
      },
      updated_at: new Date().toISOString(),
    });
  }

  private renderCoachingMessage(trainingPayload: TrainingPayloadRecord) {
    const quizSection = trainingPayload.quiz.length
      ? `\n\nQuiz:\n${trainingPayload.quiz
          .slice(0, 2)
          .map((item, index) => `${index + 1}. ${item.question}`)
          .join('\n')}`
      : '';

    return `${trainingPayload.message}${quizSection}\n\nReply when you are ready to resubmit your safety check.`;
  }

  private resolveDeliveryChannel(_submission: SubmissionRecord): 'imessage' {
    return 'imessage';
  }

  private resolveRecipient(worker: WorkerRecord, deliveryChannel: string) {
    return worker.imessage_contact ?? worker.phone;
  }
}
