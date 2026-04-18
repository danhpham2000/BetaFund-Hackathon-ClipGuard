import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthSession } from '../auth/auth.types';
import { ButterbaseService } from '../butterbase/butterbase.service';
import {
  ProcedureRecord,
  ReportRecord,
  SubmissionRecord,
  TrainingPayloadRecord,
  UserProfileRecord,
  WorkerRecord,
} from '../types/clipguard';
import { SubmissionsService } from '../submissions/submissions.service';
import { ReviewSubmissionDto } from './dto/review-submission.dto';
import { WorkerSubmitDto } from './dto/worker-submit.dto';

type SubmissionVideoAsset = {
  objectId: string;
  filename: string | null;
  downloadUrl: string;
  expiresIn: number;
};

@Injectable()
export class PortalService {
  constructor(
    private readonly butterbaseService: ButterbaseService,
    private readonly submissionsService: SubmissionsService,
  ) {}

  async getManagerDashboard(session: AuthSession) {
    const workerProfiles = await this.butterbaseService.listRows<UserProfileRecord>('user_profiles', {
      filters: {
        manager_profile_id: `eq.${session.profile.id}`,
      },
      order: 'updated_at.desc',
      limit: 100,
    });

    const workerIds = workerProfiles.flatMap((profile) => (profile.worker_id ? [profile.worker_id] : []));
    const workers = await this.listWorkers(workerIds);
    const procedures = await this.butterbaseService.listRows<ProcedureRecord>('procedures', {
      order: 'updated_at.desc',
      limit: 20,
    });
    const submissions = await this.listSubmissions(workerIds);
    const reports = await this.listReports(submissions.map((submission) => submission.id));
    const trainingPayloads = await this.listTrainingPayloads(reports.map((report) => report.id));
    const submissionVideos = await this.buildSubmissionVideoMap(submissions);

    return {
      profile: session.profile,
      summary: {
        workerCount: workerProfiles.length,
        pendingWorkerApprovals: workerProfiles.filter((profile) => profile.approval_status !== 'approved').length,
        pendingSubmissionReviews: submissions.filter(
          (submission) => (submission.review_status ?? 'pending') === 'pending',
        ).length,
        liveProcedures: procedures.length,
      },
      workers: workerProfiles.map((profile) => ({
        profile,
        worker: workers.find((worker) => worker.id === profile.worker_id) ?? null,
      })),
      submissions: submissions.map((submission) => ({
        submission,
        worker: workers.find((worker) => worker.id === submission.worker_id) ?? null,
        video: submissionVideos.get(submission.id) ?? null,
        report: reports.find((report) => report.submission_id === submission.id) ?? null,
        trainingPayload: trainingPayloads.find((training) =>
          reports.some((report) => report.id === training.report_id && report.submission_id === submission.id),
        ) ?? null,
      })),
      procedures,
    };
  }

  async approveWorker(session: AuthSession, profileId: string) {
    const profile = await this.getAssignedWorkerProfile(session.profile.id, profileId);
    return this.butterbaseService.updateRow<UserProfileRecord>('user_profiles', profile.id, {
      approval_status: 'approved',
      updated_at: new Date().toISOString(),
    });
  }

  async reviewSubmission(session: AuthSession, submissionId: string, dto: ReviewSubmissionDto) {
    const dashboard = await this.getManagerDashboard(session);
    const submissionEntry = dashboard.submissions.find((entry) => entry.submission.id === submissionId);

    if (!submissionEntry) {
      throw new NotFoundException(`Submission ${submissionId} is not assigned to this manager.`);
    }

    return this.butterbaseService.updateRow<SubmissionRecord>('submissions', submissionId, {
      review_status: dto.status,
      reviewed_by_profile_id: session.profile.id,
      reviewed_at: new Date().toISOString(),
      review_notes: dto.notes ?? null,
      manager_action_required: dto.status !== 'approved',
      updated_at: new Date().toISOString(),
    });
  }

  async getWorkerDashboard(session: AuthSession) {
    const profile = session.profile;
    if (!profile.worker_id) {
      throw new ForbiddenException('This worker account is not linked to a warehouse worker record yet.');
    }

    const worker = await this.butterbaseService.getRowById<WorkerRecord>('workers', profile.worker_id);
    const procedures = await this.butterbaseService.listRows<ProcedureRecord>('procedures', {
      filters: {
        parsing_status: 'eq.ready',
      },
      order: 'updated_at.desc',
      limit: 20,
    });
    const submissions = await this.listSubmissions([worker.id], 20);
    const reports = await this.listReports(submissions.map((submission) => submission.id));
    const trainingPayloads = await this.listTrainingPayloads(reports.map((report) => report.id));
    const submissionVideos = await this.buildSubmissionVideoMap(submissions);

    return {
      profile,
      worker,
      procedures,
      submissions: submissions.map((submission) => ({
        submission,
        video: submissionVideos.get(submission.id) ?? null,
        report: reports.find((report) => report.submission_id === submission.id) ?? null,
        trainingPayload:
          trainingPayloads.find((training) =>
            reports.some((report) => report.id === training.report_id && report.submission_id === submission.id),
          ) ?? null,
      })),
    };
  }

  async submitWorkerFootage(session: AuthSession, dto: WorkerSubmitDto) {
    const dashboard = await this.getWorkerDashboard(session);
    // A worker's first clip is the thing the manager needs to review, so pending accounts must be
    // able to submit footage instead of being blocked at the API boundary.
    const managerReviewRequired = dashboard.profile.approval_status !== 'approved';

    const worker = dto.phone || dto.imessageContact
      ? await this.butterbaseService.updateRow<WorkerRecord>('workers', dashboard.worker.id, {
          phone: dto.phone ?? dashboard.worker.phone,
          imessage_contact: dto.imessageContact ?? dashboard.worker.imessage_contact,
          updated_at: new Date().toISOString(),
        })
      : dashboard.worker;

    const created = await this.submissionsService.createSubmission({
      workerExternalId: worker.external_worker_id,
      workerName: worker.name,
      role: worker.role ?? undefined,
      zone: worker.zone ?? undefined,
      phone: worker.phone ?? undefined,
      imessageContact: worker.imessage_contact ?? undefined,
      deliveryChannel: 'imessage',
      procedureId: dto.procedureId,
      videoObjectId: dto.videoObjectId,
      videoFilename: dto.videoFilename,
      videoDurationSeconds: dto.videoDurationSeconds,
      sourceType: 'worker_portal',
    });
    const submission = managerReviewRequired
      ? await this.butterbaseService.updateRow<SubmissionRecord>('submissions', created.submission.id, {
          manager_action_required: true,
          review_status: 'pending',
          updated_at: new Date().toISOString(),
        })
      : created.submission;

    const analysis = await this.submissionsService.analyzeSubmission(submission.id, {
      language: dto.language,
    });
    const video = await this.createSubmissionVideoAsset(submission);

    return {
      submission,
      video,
      warnings: managerReviewRequired
        ? [
            ...created.warnings,
            'Your submission was sent to your manager for review while your worker account is still pending approval.',
          ]
        : created.warnings,
      managerReviewRequired,
      analysis,
    };
  }

  async getManagerSubmissionVideoUrl(session: AuthSession, submissionId: string) {
    const dashboard = await this.getManagerDashboard(session);
    const entry = dashboard.submissions.find((item) => item.submission.id === submissionId);
    if (!entry) {
      throw new NotFoundException(`Submission ${submissionId} is not assigned to this manager.`);
    }

    return {
      submissionId,
      video: await this.createSubmissionVideoAsset(entry.submission),
    };
  }

  async getWorkerSubmissionVideoUrl(session: AuthSession, submissionId: string) {
    if (!session.profile.worker_id) {
      throw new ForbiddenException('This worker account is not linked to a warehouse worker record yet.');
    }

    const submissions = await this.listSubmissions([session.profile.worker_id], 100);
    const submission = submissions.find((item) => item.id === submissionId);
    if (!submission) {
      throw new NotFoundException(`Submission ${submissionId} is not accessible for this worker.`);
    }

    return {
      submissionId,
      video: await this.createSubmissionVideoAsset(submission),
    };
  }

  async getCoachingAudioUrl(session: AuthSession, submissionId: string) {
    const submissions = await this.listSubmissions(
      session.profile.worker_id ? [session.profile.worker_id] : [],
      100,
    );
    const submission = submissions.find((s) => s.id === submissionId);
    if (!submission) {
      throw new NotFoundException(`Submission ${submissionId} is not accessible for this user.`);
    }

    const reports = await this.listReports([submissionId]);
    if (!reports.length) {
      throw new NotFoundException(`No report found for submission ${submissionId}.`);
    }

    const trainingPayloads = await this.listTrainingPayloads([reports[0].id]);
    const payload = trainingPayloads[0];

    if (!payload?.audio_object_id) {
      throw new NotFoundException('Coaching audio is not yet available for this submission.');
    }

    const { downloadUrl, expiresIn } = await this.butterbaseService.createDownloadUrl(payload.audio_object_id);
    return {
      audioUrl: downloadUrl,
      expiresIn,
      language: payload.language ?? 'en',
      audioGenerationStatus: payload.audio_generation_status,
    };
  }

  private async getAssignedWorkerProfile(managerProfileId: string, profileId: string) {
    const profile = await this.butterbaseService.getRowById<UserProfileRecord>('user_profiles', profileId);
    if (profile.manager_profile_id !== managerProfileId || profile.role !== 'worker') {
      throw new NotFoundException(`Worker profile ${profileId} is not assigned to this manager.`);
    }

    return profile;
  }

  private async listWorkers(workerIds: string[]) {
    if (!workerIds.length) {
      return [] as WorkerRecord[];
    }

    return this.butterbaseService.listRows<WorkerRecord>('workers', {
      filters: {
        id: `in.(${workerIds.join(',')})`,
      },
      limit: workerIds.length,
    });
  }

  private async listSubmissions(workerIds: string[], limit = 30) {
    if (!workerIds.length) {
      return [] as SubmissionRecord[];
    }

    return this.butterbaseService.listRows<SubmissionRecord>('submissions', {
      filters: {
        worker_id: `in.(${workerIds.join(',')})`,
      },
      order: 'submitted_at.desc',
      limit,
    });
  }

  private async listReports(submissionIds: string[]) {
    if (!submissionIds.length) {
      return [] as ReportRecord[];
    }

    return this.butterbaseService.listRows<ReportRecord>('reports', {
      filters: {
        submission_id: `in.(${submissionIds.join(',')})`,
      },
      limit: submissionIds.length,
    });
  }

  private async listTrainingPayloads(reportIds: string[]) {
    if (!reportIds.length) {
      return [] as TrainingPayloadRecord[];
    }

    return this.butterbaseService.listRows<TrainingPayloadRecord>('training_payloads', {
      filters: {
        report_id: `in.(${reportIds.join(',')})`,
      },
      limit: reportIds.length,
    });
  }

  private async buildSubmissionVideoMap(submissions: SubmissionRecord[]) {
    // Video URLs are short-lived signed links. We resolve them in one place so both manager and
    // worker dashboards get a consistent payload shape and can refresh via dedicated endpoints.
    const pairs = await Promise.all(
      submissions.map(async (submission) => {
        const video = await this.createSubmissionVideoAsset(submission);
        return [submission.id, video] as const;
      }),
    );

    return new Map<string, SubmissionVideoAsset>(pairs);
  }

  private async createSubmissionVideoAsset(submission: SubmissionRecord): Promise<SubmissionVideoAsset> {
    const download = await this.butterbaseService.createDownloadUrl(submission.video_object_id);
    return {
      objectId: submission.video_object_id,
      filename: submission.video_filename,
      downloadUrl: download.downloadUrl,
      expiresIn: download.expiresIn,
    };
  }
}
