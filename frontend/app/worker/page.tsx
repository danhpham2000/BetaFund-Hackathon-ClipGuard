"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, Languages, LoaderCircle, LogOut, Send, ShieldCheck, Video, Volume2 } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  API_BASE,
  AuthSession,
  LanguageCode,
  Report,
  SubmissionVideoAsset,
  SUPPORTED_LANGUAGES,
  TrainingPayload,
  WorkerDashboard,
  apiFetch,
  formatRelativeDate,
  readVideoDuration,
  uploadFileThroughBackend,
} from "@/lib/clipguard"
import { clearStoredSession, readStoredSession } from "@/lib/session"

type SubmissionAnalysis = {
  submission: { id: string }
  report: Report
  trainingPayload: TrainingPayload | null
}

export default function WorkerPage() {
  const router = useRouter()
  const [session, setSession] = useState<AuthSession | null>(null)
  const [dashboard, setDashboard] = useState<WorkerDashboard | null>(null)
  const [selectedProcedureId, setSelectedProcedureId] = useState("")
  const [phone, setPhone] = useState("")
  const [imessageContact, setImessageContact] = useState("")
  const [language, setLanguage] = useState<LanguageCode>("en")
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [latestAnalysis, setLatestAnalysis] = useState<SubmissionAnalysis | null>(null)
  const [statusMessage, setStatusMessage] = useState("Worker portal ready for a warehouse clip.")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isHydrating, setIsHydrating] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const stored = readStoredSession()
    if (!stored) {
      router.replace("/auth?role=worker")
      return
    }
    if (!stored.profile) {
      if (stored.profileMissing) {
        router.replace("/auth/complete-profile")
      } else {
        router.replace("/auth?role=worker")
      }
      return
    }
    if (stored.profile.role !== "worker") {
      router.replace("/manager")
      return
    }

    setSession(stored)
    void loadDashboard(stored)
  }, [router])

  async function loadDashboard(activeSession: AuthSession) {
    setIsRefreshing(true)
    setErrorMessage(null)

    try {
      const nextDashboard = await apiFetch<WorkerDashboard>("/portal/worker/dashboard", {}, activeSession.accessToken)
      setDashboard(nextDashboard)
      setPhone(nextDashboard.worker.phone ?? "")
      setImessageContact(nextDashboard.worker.imessage_contact ?? "")
      setSelectedProcedureId((current) => current || nextDashboard.procedures[0]?.id || "")
    } catch (error) {
      const message = asMessage(error)
      const normalized = message.toLowerCase()
      if (
        normalized.includes("authorization") ||
        normalized.includes("unauthorized") ||
        normalized.includes("invalid token")
      ) {
        clearStoredSession()
        router.replace("/auth?role=worker")
        return
      }
      setErrorMessage(message)
    } finally {
      setIsHydrating(false)
      setIsRefreshing(false)
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!session || !dashboard) {
      return
    }
    if (!selectedProcedureId) {
      setErrorMessage("Choose an approved procedure before submitting a clip.")
      return
    }
    if (!videoFile) {
      setErrorMessage("Choose an MP4 clip before submitting footage.")
      return
    }

    setIsSubmitting(true)
    setErrorMessage(null)
    setStatusMessage("Uploading video and running the SOP comparison.")

    try {
      const [videoObjectId, videoDurationSeconds] = await Promise.all([
        uploadFileThroughBackend("worker_video", videoFile),
        readVideoDuration(videoFile),
      ])

      const response = await apiFetch<{
        submission: { id: string }
        analysis: { report: Report; trainingPayload: TrainingPayload | null; cached: boolean }
        warnings: string[]
        managerReviewRequired: boolean
      }>(
        "/portal/worker/submissions",
        {
          method: "POST",
          body: JSON.stringify({
            procedureId: selectedProcedureId,
            videoObjectId,
            videoFilename: videoFile.name,
            videoDurationSeconds,
            phone,
            imessageContact,
            language,
          }),
        },
        session.accessToken
      )

      setLatestAnalysis({
        submission: response.submission,
        report: response.analysis.report,
        trainingPayload: response.analysis.trainingPayload,
      })
      setStatusMessage(
        response.managerReviewRequired
          ? "Clip submitted. Your manager review is still required before worker approval is complete."
          : response.analysis.trainingPayload?.delivery_status === "sent"
            ? "Clip verified and coaching was delivered to iMessage."
            : "Clip verified. Coaching payload is ready or pending delivery."
      )
      setVideoFile(null)
      await loadDashboard(session)
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  const latestSubmissions = useMemo(() => dashboard?.submissions ?? [], [dashboard])

  if (isHydrating) {
    return <PortalLoading label="Loading worker portal" />
  }

  if (!session || !dashboard) {
    return null
  }

  return (
    <main className="min-h-screen px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <Card className="border-border bg-card/86 text-card-foreground dark:border-white/10 dark:bg-white/6 dark:text-white">
          <CardContent className="flex flex-col gap-6 p-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-4">
              <Badge className="bg-[#9ef1d8]/16 text-[#b5f8e7]">Worker portal</Badge>
              <div className="space-y-2">
                <h1 className="text-4xl font-semibold">Submit warehouse footage and keep coaching close.</h1>
                <p className="max-w-2xl text-base leading-7 text-muted-foreground dark:text-white/70">
                  This portal keeps the worker path short: choose the SOP, upload the clip, and confirm the
                  iMessage destination for corrective coaching.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="outline" className="border-border bg-background/70 text-muted-foreground dark:border-white/15 dark:bg-white/5 dark:text-white/72">
                {session.user.email}
              </Badge>
              <Button
                variant="outline"
                className="border-border bg-background/70 text-foreground hover:bg-muted dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                onClick={() => {
                  clearStoredSession()
                  router.replace("/auth?role=worker")
                }}
              >
                <LogOut className="mr-2 size-4" />
                Sign out
              </Button>
            </div>
          </CardContent>
        </Card>

        {dashboard.profile.approval_status !== "approved" ? (
          <Alert className="border-[#ffd07d]/30 bg-[#ffd07d]/10 text-foreground dark:text-white">
            <AlertTriangle className="size-4" />
            <AlertTitle>Awaiting manager approval</AlertTitle>
            <AlertDescription>
              Your account is still pending final approval, but you can already submit your first warehouse clip.
              ClipGuard will route it to your manager for review.
            </AlertDescription>
          </Alert>
        ) : null}

        {errorMessage ? (
          <Alert className="border-red-400/30 bg-red-500/10 text-foreground dark:text-white">
            <AlertTitle>Submission failed</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        <section className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
          <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
            <CardHeader>
              <CardTitle>Footage submission</CardTitle>
              <CardDescription className="text-muted-foreground dark:text-white/68">
                Upload one MP4 clip, keep the contact route current, and send the verification job directly into the queue.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4" onSubmit={handleSubmit}>
                <div className="grid gap-2">
                  <Label>Procedure</Label>
                  <Select value={selectedProcedureId} onValueChange={setSelectedProcedureId}>
                    <SelectTrigger className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white">
                      <SelectValue placeholder="Choose a procedure" />
                    </SelectTrigger>
                    <SelectContent>
                      {dashboard.procedures.map((procedure) => (
                        <SelectItem key={procedure.id} value={procedure.id}>
                          {procedure.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Phone number">
                    <Input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                      placeholder="+1 415 555 0100"
                    />
                  </Field>
                  <Field label="Preferred iMessage contact">
                    <Input
                      value={imessageContact}
                      onChange={(event) => setImessageContact(event.target.value)}
                      className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                      placeholder="email or phone if different"
                    />
                  </Field>
                </div>

                <Field label="Coaching language">
                  <Select value={language} onValueChange={(v) => setLanguage(v as LanguageCode)}>
                    <SelectTrigger className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white">
                      <Languages className="mr-2 size-4 shrink-0 opacity-60" />
                      <SelectValue placeholder="Choose language" />
                    </SelectTrigger>
                    <SelectContent>
                      {SUPPORTED_LANGUAGES.map((lang) => (
                        <SelectItem key={lang.code} value={lang.code}>
                          {lang.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Warehouse MP4">
                  <Input
                    type="file"
                    accept="video/mp4"
                    className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                    onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)}
                    required
                  />
                </Field>

                <Button
                  type="submit"
                  className="bg-[#d7ff68] text-[#142000] hover:bg-[#c8ef58]"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <Send className="mr-2 size-4" />}
                  Submit clip
                </Button>
                <p className="text-sm text-muted-foreground dark:text-white/56">{statusMessage}</p>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
            <CardHeader>
              <CardTitle>Latest verified result</CardTitle>
              <CardDescription className="text-muted-foreground dark:text-white/68">
                The most recent analysis is shown here with the coaching state that followed it.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {latestAnalysis ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline" className="border-border bg-background/70 text-foreground/80 dark:border-white/15 dark:bg-white/5 dark:text-white/78">
                      Risk: {latestAnalysis.report.risk_level}
                    </Badge>
                    <Badge variant="outline" className="border-border bg-background/70 text-foreground/80 dark:border-white/15 dark:bg-white/5 dark:text-white/78">
                      Score: {latestAnalysis.report.overall_score}
                    </Badge>
                    <Badge variant="outline" className="border-border bg-background/70 text-foreground/80 dark:border-white/15 dark:bg-white/5 dark:text-white/78">
                      {latestAnalysis.trainingPayload?.delivery_status ?? "no delivery state"}
                    </Badge>
                  </div>
                  <div className="rounded-3xl border border-border bg-background/65 p-4 dark:border-white/10 dark:bg-black/18">
                    <p className="font-medium">{latestAnalysis.report.summary}</p>
                    <p className="mt-3 text-sm leading-7 text-muted-foreground dark:text-white/68">
                      Recommendation: {latestAnalysis.report.recommended_action}
                    </p>
                  </div>
                  {latestAnalysis.trainingPayload ? (
                    <div className="rounded-3xl border border-[#9ef1d8]/18 bg-[#9ef1d8]/8 p-4 space-y-3">
                      <p className="font-medium">{latestAnalysis.trainingPayload.title}</p>
                      <p className="text-sm leading-7 text-foreground/80 dark:text-white/72">{latestAnalysis.trainingPayload.message}</p>
                      {latestAnalysis.trainingPayload.audio_generation_status === "ready" && latestAnalysis.submission ? (
                        <CoachingAudioPlayer
                          submissionId={latestAnalysis.submission.id}
                          accessToken={session.accessToken}
                          language={latestAnalysis.trainingPayload.language ?? "en"}
                        />
                      ) : latestAnalysis.trainingPayload.audio_generation_status === "processing" ? (
                        <div className="flex items-center gap-2 text-xs text-white/55">
                          <LoaderCircle className="size-3 animate-spin" />
                          <span>Generating coaching audio…</span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : (
                <EmptyPanel
                  title="No completed analysis yet"
                  description="Submit a worker clip to generate a report and a coaching message."
                />
              )}
            </CardContent>
          </Card>
        </section>

        <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Submission history</CardTitle>
                <CardDescription className="text-white/68">
                  Track what has already been reviewed and whether coaching reached iMessage.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                  className="border-border bg-background/70 text-foreground hover:bg-muted dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                onClick={() => void loadDashboard(session)}
                disabled={isRefreshing}
              >
                {isRefreshing ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <ShieldCheck className="mr-2 size-4" />}
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4">
            {latestSubmissions.length ? (
              latestSubmissions.map(({ submission, video, report, trainingPayload }) => (
                <div key={submission.id} className="rounded-3xl border border-border bg-background/65 p-5 dark:border-white/10 dark:bg-black/18">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-medium">{submission.submission_code}</p>
                      <p className="mt-1 text-sm text-muted-foreground dark:text-white/60">
                        Submitted {formatRelativeDate(submission.submitted_at)} · review {submission.review_status}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="border-border bg-background/70 text-foreground/80 dark:border-white/15 dark:bg-white/5 dark:text-white/78">
                        {report?.risk_level ?? submission.ingestion_status}
                      </Badge>
                      <Badge variant="outline" className="border-border bg-background/70 text-foreground/80 dark:border-white/15 dark:bg-white/5 dark:text-white/78">
                        {trainingPayload?.delivery_status ?? "delivery pending"}
                      </Badge>
                    </div>
                  </div>
                  <Separator className="my-4 bg-white/10" />
                  <WorkerSubmissionVideo video={video} />
                  <p className="text-sm leading-7 text-foreground/80 dark:text-white/72">
                    {report?.summary ?? "The report has not been generated yet."}
                  </p>
                </div>
              ))
            ) : (
              <EmptyPanel
                title="No submissions yet"
                description="Once you upload a warehouse clip, its verification history will appear here."
              />
            )}
          </CardContent>
        </Card>

        <div className="flex justify-between text-sm text-white/52">
          <Link href="/" className="transition hover:text-white">
            Back to website
          </Link>
          <div className="flex items-center gap-2">
            <Video className="size-4" />
            <span>Worker: {dashboard.worker.name}</span>
          </div>
        </div>
      </div>
    </main>
  )
}

function PortalLoading({ label }: { label: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center text-white">
      <div className="flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-5 py-3">
        <LoaderCircle className="size-4 animate-spin" />
        <span>{label}</span>
      </div>
    </main>
  )
}

function EmptyPanel({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-white/12 bg-black/16 p-6">
      <p className="font-medium">{title}</p>
      <p className="mt-2 text-sm leading-7 text-white/66">{description}</p>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  )
}

function asMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong."
}

function WorkerSubmissionVideo({ video }: { video: SubmissionVideoAsset | null }) {
  if (!video) {
    return null
  }

  return (
    <div className="mb-4 space-y-2">
      <video src={video.downloadUrl} controls playsInline className="w-full rounded-2xl bg-black" style={{ maxHeight: 240 }} />
      <p className="text-xs text-muted-foreground dark:text-white/48">
        {video.filename ?? "submission.mp4"} · signed playback link expires in about {Math.round(video.expiresIn / 60)} min
      </p>
    </div>
  )
}

function CoachingAudioPlayer({
  submissionId,
  accessToken,
  language,
}: {
  submissionId: string
  accessToken: string
  language: string
}) {
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function fetchAudio() {
    setLoading(true)
    setError(null)
    try {
      const result = await fetch(`${API_BASE}/portal/worker/submissions/${submissionId}/coaching-audio`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      if (!result.ok) throw new Error(`Audio fetch failed with HTTP ${result.status}`)
      const data = (await result.json()) as { audioUrl: string }
      setAudioUrl(data.audioUrl)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load audio.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-2">
      {audioUrl ? (
        <div className="space-y-1">
          <p className="flex items-center gap-1 text-xs text-white/55">
            <Volume2 className="size-3" />
            Coaching audio · {language.toUpperCase()}
          </p>
          <audio src={audioUrl} controls className="w-full h-9" />
        </div>
      ) : (
        <button
          type="button"
          onClick={fetchAudio}
          disabled={loading}
          className="flex items-center gap-2 text-xs text-[#9ef1d8] hover:text-[#b5f8e7] transition"
        >
          {loading ? <LoaderCircle className="size-3 animate-spin" /> : <Volume2 className="size-3" />}
          {loading ? "Loading audio…" : `Play coaching audio (${language.toUpperCase()})`}
        </button>
      )}
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
    </div>
  )
}
