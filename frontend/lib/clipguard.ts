export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:4000/api"

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "zh", label: "中文 (Mandarin)" },
  { code: "pt", label: "Português" },
  { code: "vi", label: "Tiếng Việt" },
  { code: "tl", label: "Filipino" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
] as const

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"]

export type SyntheticScenario = {
  id: string
  scenario_code: string
  title: string
  description: string
  risk_level: string
  tags: string[]
  prompt_seed: string | null
  video_url: string | null
  video_generation_status: "none" | "processing" | "ready" | "failed"
  video_generated_at: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export type ProfileRole = "manager" | "worker"

export type UserProfile = {
  id: string
  auth_user_id: string
  email: string
  display_name: string | null
  role: ProfileRole
  manager_profile_id: string | null
  worker_id: string | null
  approval_status: "pending" | "approved"
  created_at: string
  updated_at: string
}

export type AuthUser = {
  id: string
  email: string
  email_verified: boolean
  display_name: string | null
  avatar_url: string | null
}

export type AuthResponse = {
  accessToken: string
  refreshToken: string
  expiresIn: number
  tokenType: "Bearer"
  user: AuthUser
  profile: UserProfile | null
  profileMissing?: boolean
}

export type AuthSession = AuthResponse

export type WorkerRecord = {
  id: string
  external_worker_id: string
  name: string
  role: string | null
  zone: string | null
  phone: string | null
  imessage_contact: string | null
  created_at: string
  updated_at: string
}

export type Procedure = {
  id: string
  procedure_code: string
  title: string
  role: string | null
  parsing_status: string
  source_status: string
  updated_at: string
}

export type Submission = {
  id: string
  submission_code: string
  worker_id: string
  procedure_id: string
  ingestion_status: string
  submitted_at: string
  review_status: "pending" | "approved" | "needs_follow_up"
  review_notes: string | null
}

export type SubmissionVideoAsset = {
  objectId: string
  filename: string | null
  downloadUrl: string
  expiresIn: number
}

export type Report = {
  id: string
  overall_score: number
  risk_level: string
  summary: string
  verification_status: string
  recommended_action: string
}

export type TrainingPayload = {
  id: string
  title: string
  message: string
  delivery_status: string
  delivery_channel: string
  language: string | null
  audio_object_id: string | null
  audio_generation_status: "none" | "processing" | "ready" | "failed" | null
}

export type ManagerWorkerEntry = {
  profile: UserProfile
  worker: WorkerRecord | null
}

export type ManagerSubmissionEntry = {
  submission: Submission
  worker: WorkerRecord | null
  video: SubmissionVideoAsset | null
  report: Report | null
  trainingPayload: TrainingPayload | null
}

export type ManagerDashboard = {
  profile: UserProfile
  summary: {
    workerCount: number
    pendingWorkerApprovals: number
    pendingSubmissionReviews: number
    liveProcedures: number
  }
  workers: ManagerWorkerEntry[]
  submissions: ManagerSubmissionEntry[]
  procedures: Procedure[]
}

export type WorkerSubmissionEntry = {
  submission: Submission
  video: SubmissionVideoAsset | null
  report: Report | null
  trainingPayload: TrainingPayload | null
}

export type WorkerDashboard = {
  profile: UserProfile
  worker: WorkerRecord
  procedures: Procedure[]
  submissions: WorkerSubmissionEntry[]
}

export async function readError(response: Response) {
  const raw = await response.text()

  if (!raw) {
    return `Request failed with HTTP ${response.status}`
  }

  try {
    const parsed = JSON.parse(raw) as { message?: string; error?: string }
    return parsed.message ?? parsed.error ?? raw
  } catch {
    return raw
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(init.headers ?? {}),
    },
  })

  if (!response.ok) {
    throw new Error(await readError(response))
  }

  return (await response.json()) as T
}

export async function uploadFileThroughBackend(kind: "sop_pdf" | "worker_video", file: File) {
  // Files are proxied through the backend so the browser never touches the
  // underlying storage URL. The backend forwards the bytes to Butterbase storage.
  const formData = new FormData()
  formData.append("file", file)

  const response = await fetch(`${API_BASE}/files/upload?kind=${kind}`, {
    method: "POST",
    body: formData,
  })

  if (!response.ok) {
    const raw = await response.text()
    let message = `Uploading ${file.name} failed with HTTP ${response.status}`
    try {
      const parsed = JSON.parse(raw) as { message?: string; error?: string }
      message = parsed.message ?? parsed.error ?? raw
    } catch {
      message = raw || message
    }
    throw new Error(message)
  }

  const result = (await response.json()) as { objectId: string }
  return result.objectId
}

export function readVideoDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const video = document.createElement("video")
    const objectUrl = URL.createObjectURL(file)

    video.preload = "metadata"
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(Math.round(video.duration))
    }
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error("Could not read video duration."))
    }
    video.src = objectUrl
  })
}

export function formatRelativeDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}
