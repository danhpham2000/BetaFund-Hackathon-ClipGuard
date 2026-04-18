export type ProcedureStepRecord = {
  id: string;
  procedure_id: string;
  step_code: string;
  step_order: number;
  label: string;
  required: boolean;
  evidence_type: string;
  severity_if_missing: string;
  created_at: string;
};

export type ProcedureRecord = {
  id: string;
  procedure_code: string;
  title: string;
  role: string | null;
  source_type: string;
  source_status: string;
  sop_object_id: string | null;
  sop_text: string | null;
  parsing_status: string;
  parsing_notes: string | null;
  severity_summary: Array<{ severity: string; count: number }>;
  analysis_hints: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type WorkerRecord = {
  id: string;
  external_worker_id: string;
  name: string;
  role: string | null;
  zone: string | null;
  phone: string | null;
  imessage_contact: string | null;
  created_at: string;
  updated_at: string;
};

export type UserProfileRecord = {
  id: string;
  auth_user_id: string;
  email: string;
  display_name: string | null;
  role: 'manager' | 'worker';
  manager_profile_id: string | null;
  worker_id: string | null;
  approval_status: 'pending' | 'approved';
  created_at: string;
  updated_at: string;
};

export type SubmissionRecord = {
  id: string;
  submission_code: string;
  worker_id: string;
  procedure_id: string;
  video_object_id: string;
  video_filename: string | null;
  video_duration_seconds: number | null;
  source_type: string;
  ingestion_status: string;
  submitted_at: string;
  analysis_started_at: string | null;
  analysis_completed_at: string | null;
  fallback_reason: string | null;
  observation_payload: Record<string, unknown>;
  error_payload: Record<string, unknown>;
  review_status?: 'pending' | 'approved' | 'needs_follow_up' | null;
  reviewed_by_profile_id?: string | null;
  reviewed_at?: string | null;
  review_notes?: string | null;
  manager_action_required?: boolean | null;
  created_at: string;
  updated_at: string;
};

export type ReportRecord = {
  id: string;
  report_code: string;
  submission_id: string;
  overall_score: number;
  risk_level: string;
  summary: string;
  step_results: StepResult[];
  violation_list: ViolationRecord[];
  recommended_action: string;
  verification_status: string;
  evidence_manifest: EvidenceManifestItem[];
  created_at: string;
};

export type TrainingPayloadRecord = {
  id: string;
  training_code: string;
  report_id: string;
  worker_id: string;
  title: string;
  focus_areas: string[];
  message: string;
  quiz: TrainingQuizItem[];
  delivery_status: string;
  delivery_channel: string;
  delivery_response: Record<string, unknown>;
  language: string | null;
  audio_object_id: string | null;
  audio_generation_status: 'none' | 'processing' | 'ready' | 'failed' | null;
  created_at: string;
  updated_at: string;
};

export type SyntheticScenarioRecord = {
  id: string;
  scenario_code: string;
  title: string;
  description: string;
  risk_level: string;
  tags: string[];
  prompt_seed: string | null;
  is_active: boolean;
  video_url: string | null;
  video_generation_status: 'none' | 'processing' | 'ready' | 'failed';
  metadata: Record<string, unknown>;
  created_at: string;
  video_generated_at: string | null;
};

export type TrainingQuizItem = {
  question: string;
  options: string[];
  correct_answer: string;
};

export type ObservationInput = {
  stepLabel: string;
  status: 'observed' | 'not_observed' | 'uncertain';
  timestamp?: string;
  confidence?: number;
  notes?: string;
};

export type StepResult = {
  step_id: string;
  label: string;
  status: 'passed' | 'failed' | 'uncertain';
  confidence: number;
  evidence_timestamp: string | null;
  verification_status: string;
  evidence_notes?: string;
};

export type ViolationRecord = {
  step_id: string;
  label: string;
  severity: string;
  timestamp: string | null;
  confidence: number;
  reason: string;
};

export type EvidenceManifestItem = {
  step_id: string;
  evidence_type: string;
  timestamp: string | null;
  confidence: number;
  source: string;
};
