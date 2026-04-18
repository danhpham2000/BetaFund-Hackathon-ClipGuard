"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, ClipboardCheck, Clapperboard, LoaderCircle, LogOut, ShieldCheck, Upload, Users, Video } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import {
  API_BASE,
  AuthSession,
  ManagerDashboard,
  SubmissionVideoAsset,
  SyntheticScenario,
  apiFetch,
  formatRelativeDate,
  uploadFileThroughBackend,
} from "@/lib/clipguard"
import { clearStoredSession, readStoredSession } from "@/lib/session"

export default function ManagerPage() {
  const router = useRouter()
  const [session, setSession] = useState<AuthSession | null>(null)
  const [dashboard, setDashboard] = useState<ManagerDashboard | null>(null)
  const [procedureTitle, setProcedureTitle] = useState("Forklift Pre-Operation Safety Check")
  const [procedureRole, setProcedureRole] = useState("Forklift Operator")
  const [sopText, setSopText] = useState(
    "1. Wear high-visibility vest before operating the forklift.\n2. Inspect the forklift exterior and forks for visible damage.\n3. Check brakes before movement.\n4. Confirm the aisle and path are clear before driving."
  )
  const [sopFile, setSopFile] = useState<File | null>(null)
  const [statusMessage, setStatusMessage] = useState("Manager controls are ready.")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isHydrating, setIsHydrating] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isIngesting, setIsIngesting] = useState(false)
  const [busyWorkerId, setBusyWorkerId] = useState<string | null>(null)
  const [busySubmissionId, setBusySubmissionId] = useState<string | null>(null)
  const [scenarios, setScenarios] = useState<SyntheticScenario[]>([])
  const [busyScenarioId, setBusyScenarioId] = useState<string | null>(null)
  const [isGeneratingAll, setIsGeneratingAll] = useState(false)

  useEffect(() => {
    const stored = readStoredSession()
    if (!stored) {
      router.replace("/auth?role=manager")
      return
    }
    if (!stored.profile) {
      if (stored.profileMissing) {
        router.replace("/auth/complete-profile")
      } else {
        router.replace("/auth?role=manager")
      }
      return
    }
    if (stored.profile.role !== "manager") {
      router.replace("/worker")
      return
    }

    setSession(stored)
    void loadDashboard(stored)
    void loadScenarios()
  }, [router])

  async function loadDashboard(activeSession: AuthSession) {
    setIsRefreshing(true)
    setErrorMessage(null)

    try {
      const nextDashboard = await apiFetch<ManagerDashboard>("/portal/manager/dashboard", {}, activeSession.accessToken)
      setDashboard(nextDashboard)
    } catch (error) {
      const message = asMessage(error)
      const normalized = message.toLowerCase()
      if (
        normalized.includes("authorization") ||
        normalized.includes("unauthorized") ||
        normalized.includes("invalid token")
      ) {
        clearStoredSession()
        router.replace("/auth?role=manager")
        return
      }
      setErrorMessage(message)
    } finally {
      setIsHydrating(false)
      setIsRefreshing(false)
    }
  }

  async function handleApproveWorker(profileId: string) {
    if (!session) {
      return
    }

    setBusyWorkerId(profileId)
    setErrorMessage(null)

    try {
      await apiFetch(`/portal/manager/workers/${profileId}/approve`, { method: "POST" }, session.accessToken)
      setStatusMessage("Worker approved. They can now submit footage from the worker portal.")
      await loadDashboard(session)
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setBusyWorkerId(null)
    }
  }

  async function handleReviewSubmission(submissionId: string, status: "approved" | "needs_follow_up") {
    if (!session) {
      return
    }

    setBusySubmissionId(submissionId)
    setErrorMessage(null)

    try {
      await apiFetch(
        `/portal/manager/submissions/${submissionId}/review`,
        {
          method: "POST",
          body: JSON.stringify({
            status,
            notes:
              status === "approved"
                ? "Manager approved the submission outcome."
                : "Manager requested follow-up after reviewing the report.",
          }),
        },
        session.accessToken
      )
      setStatusMessage(
        status === "approved"
          ? "Submission approved and closed by manager."
          : "Submission flagged for follow-up."
      )
      await loadDashboard(session)
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setBusySubmissionId(null)
    }
  }

  async function handleIngestProcedure(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsIngesting(true)
    setErrorMessage(null)

    try {
      let sopObjectId: string | undefined

      if (sopFile) {
        sopObjectId = await uploadFileThroughBackend("sop_pdf", sopFile)
      }

      await apiFetch(
        "/procedures/ingest",
        {
          method: "POST",
          body: JSON.stringify({
            title: procedureTitle,
            role: procedureRole,
            sopText,
            sopObjectId,
          }),
        },
        session?.accessToken
      )

      setStatusMessage("Procedure ingested. Workers will see it in their submission portal once parsing is ready.")
      setSopFile(null)
      if (session) {
        await loadDashboard(session)
      }
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setIsIngesting(false)
    }
  }

  async function loadScenarios() {
    try {
      const data = await apiFetch<SyntheticScenario[]>("/synthetic-scenarios")
      setScenarios(data)
    } catch {
      // non-critical — scenarios panel is supplementary
    }
  }

  async function handleGenerateVideo(scenarioId: string) {
    setBusyScenarioId(scenarioId)
    try {
      await apiFetch(`/synthetic-scenarios/${scenarioId}/generate-video`, { method: "POST" }, session?.accessToken)
      // Optimistically mark as processing in local state
      setScenarios((prev) =>
        prev.map((s) => (s.id === scenarioId ? { ...s, video_generation_status: "processing" } : s))
      )
      setStatusMessage("Video generation started. The scenario card will update when the clip is ready.")
      window.setTimeout(() => void loadScenarios(), 1500)
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setBusyScenarioId(null)
    }
  }


  useEffect(() => {
    const hasProcessing = scenarios.some((s) => s.video_generation_status === "processing")
    if (!hasProcessing) {
      return
    }

    let cancelled = false
    const interval = window.setInterval(() => {
      if (cancelled) return
      void loadScenarios()
    }, 8000)

    void loadScenarios()

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [scenarios])

  async function handleGenerateAllVideos() {
    setIsGeneratingAll(true)
    try {
      await apiFetch("/synthetic-scenarios/generate-all", { method: "POST" }, session?.accessToken)
      setScenarios((prev) =>
        prev.map((s) =>
          s.video_generation_status === "none" || s.video_generation_status === "failed"
            ? { ...s, video_generation_status: "processing" }
            : s
        )
      )
      setStatusMessage("Video generation started for all pending scenarios.")
      window.setTimeout(() => void loadScenarios(), 1500)
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setIsGeneratingAll(false)
    }
  }

  const workerCards = useMemo(() => dashboard?.workers ?? [], [dashboard])
  const submissionCards = useMemo(() => dashboard?.submissions ?? [], [dashboard])

  if (isHydrating) {
    return <PortalLoading label="Loading manager workspace" />
  }

  if (!session || !dashboard) {
    return null
  }

  return (
    <main className="min-h-screen px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <PortalHeader
          title="Manager workspace"
          subtitle="Approve workers, ingest SOPs, and review warehouse submissions from one control plane."
          email={session.user.email}
          onLogout={() => {
            clearStoredSession()
            router.replace("/auth?role=manager")
          }}
        />

        {errorMessage ? (
          <Alert className="border-red-400/30 bg-red-500/10 text-foreground dark:text-white">
            <AlertTitle>Manager action failed</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Workers" value={String(dashboard.summary.workerCount)} icon={Users} />
          <SummaryCard label="Pending approvals" value={String(dashboard.summary.pendingWorkerApprovals)} icon={ShieldCheck} />
          <SummaryCard
            label="Pending reviews"
            value={String(dashboard.summary.pendingSubmissionReviews)}
            icon={ClipboardCheck}
          />
          <SummaryCard label="Live procedures" value={String(dashboard.summary.liveProcedures)} icon={CheckCircle2} />
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
          <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
            <CardHeader>
              <CardTitle>Worker approvals</CardTitle>
              <CardDescription className="text-muted-foreground dark:text-white/68">
                Every worker account routes through manager approval before warehouse submissions are accepted.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {workerCards.length ? (
                workerCards.map(({ profile, worker }) => (
                  <div key={profile.id} className="rounded-3xl border border-border bg-background/65 p-4 dark:border-white/10 dark:bg-black/18">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{worker?.name ?? profile.display_name ?? profile.email}</p>
                        <p className="mt-1 text-sm text-muted-foreground dark:text-white/66">
                          {worker?.role ?? "Warehouse worker"} · {worker?.zone ?? "Unassigned"}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground/80 dark:text-white/48">{profile.email}</p>
                      </div>
                      <Badge
                        className={
                          profile.approval_status === "approved"
                            ? "bg-[#9ef1d8]/18 text-[#aef5e1]"
                            : "bg-[#ffd07d]/18 text-[#ffdca4]"
                        }
                      >
                        {profile.approval_status}
                      </Badge>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <p className="text-sm text-muted-foreground dark:text-white/58">
                        iMessage contact: {worker?.imessage_contact ?? worker?.phone ?? "not set"}
                      </p>
                      {profile.approval_status !== "approved" ? (
                        <Button
                          size="sm"
                          className="bg-[#d7ff68] text-[#132000] hover:bg-[#c7ef58]"
                          onClick={() => handleApproveWorker(profile.id)}
                          disabled={busyWorkerId === profile.id}
                        >
                          {busyWorkerId === profile.id ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : null}
                          Approve worker
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))
              ) : (
                <EmptyPanel
                  title="No workers linked yet"
                  description="Ask workers to sign up with the manager email shown in this portal."
                />
              )}
            </CardContent>
          </Card>

          <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
            <CardHeader>
              <CardTitle>Procedure ingestion</CardTitle>
              <CardDescription className="text-muted-foreground dark:text-white/68">
                Upload an SOP PDF, add fallback text, and make the procedure available to worker submissions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4" onSubmit={handleIngestProcedure}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Procedure title">
                    <Input
                      value={procedureTitle}
                      onChange={(event) => setProcedureTitle(event.target.value)}
                      className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                      required
                    />
                  </Field>
                  <Field label="Role">
                    <Input
                      value={procedureRole}
                      onChange={(event) => setProcedureRole(event.target.value)}
                      className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                      required
                    />
                  </Field>
                </div>
                <Field label="Fallback SOP text">
                  <Textarea
                    value={sopText}
                    onChange={(event) => setSopText(event.target.value)}
                    className="min-h-40 border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                    required
                  />
                </Field>
                <Field label="Optional SOP PDF">
                  <Input
                    type="file"
                    accept="application/pdf"
                    className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                    onChange={(event) => setSopFile(event.target.files?.[0] ?? null)}
                  />
                </Field>
                <Button type="submit" className="bg-[#d7ff68] text-[#142000] hover:bg-[#c8ef58]" disabled={isIngesting}>
                  {isIngesting ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <Upload className="mr-2 size-4" />}
                  Publish procedure
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>

        <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Recent submission reviews</CardTitle>
                <CardDescription className="text-white/68">
                  Review compliance outcomes, watch uploaded footage, and close items before they remain in the follow-up queue.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                  className="border-border bg-background/70 text-foreground hover:bg-muted dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                onClick={() => void loadDashboard(session)}
                disabled={isRefreshing}
              >
                {isRefreshing ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : null}
                Refresh
              </Button>
            </div>
            <p className="text-sm text-muted-foreground dark:text-white/58">{statusMessage}</p>
          </CardHeader>
          <CardContent className="grid gap-4">
            {submissionCards.length ? (
              submissionCards.map(({ submission, worker, video, report, trainingPayload }) => (
                <div key={submission.id} className="rounded-3xl border border-white/10 bg-black/18 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-medium">{worker?.name ?? submission.submission_code}</p>
                      <p className="text-sm text-white/62">
                        Submitted {formatRelativeDate(submission.submitted_at)} · review {submission.review_status}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="border-white/15 bg-white/5 text-white/78">
                        {report?.risk_level ?? "pending report"}
                      </Badge>
                      <Badge variant="outline" className="border-white/15 bg-white/5 text-white/78">
                        {trainingPayload?.delivery_status ?? "no coaching payload"}
                      </Badge>
                    </div>
                  </div>
                  <Separator className="my-4 bg-white/10" />
                  <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
                    <div className="space-y-3">
                      <SubmissionVideoPanel video={video} />
                      <p className="text-sm leading-7 text-white/72">{report?.summary ?? "Awaiting analysis output."}</p>
                      <p className="text-sm text-white/54">
                        Recommendation: {report?.recommended_action ?? "No recommendation available yet."}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <Button
                        size="sm"
                        className="bg-[#d7ff68] text-[#162100] hover:bg-[#c7ef58]"
                        onClick={() => handleReviewSubmission(submission.id, "approved")}
                        disabled={busySubmissionId === submission.id}
                      >
                        {busySubmissionId === submission.id ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : null}
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-white/10 bg-white/5 text-white hover:bg-white/10"
                        onClick={() => handleReviewSubmission(submission.id, "needs_follow_up")}
                        disabled={busySubmissionId === submission.id}
                      >
                        Needs follow-up
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <EmptyPanel
                title="No submissions yet"
                description="Once approved workers upload footage, the review queue will populate here."
              />
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Clapperboard className="size-4 text-[#9ef1d8]" />
                  Synthetic safety scenarios
                </CardTitle>
                <CardDescription className="text-muted-foreground dark:text-white/68">
                  AI-generated warehouse failure clips augment sparse real-world edge-case footage for Track 4 coverage.
                  Each video is generated by IonRouter from a structured warehouse hazard prompt.
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="border-border bg-background/70 text-foreground hover:bg-muted dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                onClick={() => void handleGenerateAllVideos()}
                disabled={isGeneratingAll}
              >
                {isGeneratingAll ? (
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                ) : (
                  <Video className="mr-2 size-4" />
                )}
                Generate all videos
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {scenarios.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {scenarios.map((scenario) => (
                  <ScenarioCard
                    key={scenario.id}
                    scenario={scenario}
                    isBusy={busyScenarioId === scenario.id}
                    onGenerate={() => void handleGenerateVideo(scenario.id)}
                  />
                ))}
              </div>
            ) : (
              <EmptyPanel
                title="No synthetic scenarios loaded"
                description="Scenarios are seeded automatically on first load. Refresh the page if this persists."
              />
            )}
          </CardContent>
        </Card>

        <div className="flex justify-between text-sm text-white/52">
          <Link href="/" className="transition hover:text-white">
            Back to website
          </Link>
          <p>Manager email: {session.user.email}</p>
        </div>
      </div>
    </main>
  )
}

function SummaryCard({
  label,
  value,
  icon: Icon,
}: {
  label: string
  value: string
  icon: typeof Users
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-white">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-white/58">{label}</p>
          <p className="mt-2 text-3xl font-semibold">{value}</p>
        </div>
        <div className="flex size-12 items-center justify-center rounded-2xl bg-[#9ef1d8]/12 text-[#9ef1d8]">
          <Icon className="size-5" />
        </div>
      </CardContent>
    </Card>
  )
}

function PortalHeader({
  title,
  subtitle,
  email,
  onLogout,
}: {
  title: string
  subtitle: string
  email: string
  onLogout: () => void
}) {
  return (
    <Card className="border-white/10 bg-white/6 text-white">
      <CardContent className="flex flex-col gap-6 p-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-4">
          <Badge className="bg-[#d7ff68] text-[#172400]">ClipGuard Portal</Badge>
          <div className="space-y-2">
            <h1 className="text-4xl font-semibold">{title}</h1>
            <p className="max-w-2xl text-base leading-7 text-white/70">{subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="outline" className="border-white/15 bg-white/5 text-white/72">
            {email}
          </Badge>
          <Button variant="outline" className="border-white/10 bg-white/5 text-white hover:bg-white/10" onClick={onLogout}>
            <LogOut className="mr-2 size-4" />
            Sign out
          </Button>
        </div>
      </CardContent>
    </Card>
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

function SubmissionVideoPanel({ video }: { video: SubmissionVideoAsset | null }) {
  if (!video) {
    return (
      <div className="flex h-44 items-center justify-center rounded-2xl border border-dashed border-white/12 bg-black/24">
        <div className="flex flex-col items-center gap-2 text-white/40">
          <Video className="size-6" />
          <p className="text-xs">Submission video unavailable</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <video src={video.downloadUrl} controls playsInline className="w-full rounded-2xl bg-black" style={{ maxHeight: 260 }} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/48">
        <span>{video.filename ?? "worker-footage.mp4"}</span>
        <span>Signed URL expires in about {Math.round(video.expiresIn / 60)} min</span>
      </div>
    </div>
  )
}

function ScenarioCard({
  scenario,
  isBusy,
  onGenerate,
}: {
  scenario: SyntheticScenario
  isBusy: boolean
  onGenerate: () => void
}) {
  const statusColor =
    scenario.video_generation_status === "ready"
      ? "bg-[#9ef1d8]/18 text-[#aef5e1]"
      : scenario.video_generation_status === "processing"
        ? "bg-[#ffd07d]/18 text-[#ffdca4]"
        : scenario.video_generation_status === "failed"
          ? "bg-red-500/18 text-red-300"
          : "bg-white/8 text-white/55"

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-border bg-background/65 p-4 dark:border-white/10 dark:bg-black/18">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium leading-tight">{scenario.title}</p>
        <Badge className="shrink-0 bg-red-500/18 text-red-300 text-xs">{scenario.risk_level}</Badge>
      </div>

      <p className="text-sm leading-6 text-muted-foreground dark:text-white/62">{scenario.description}</p>

      <div className="flex flex-wrap gap-1">
        {scenario.tags.map((tag) => (
          <Badge key={tag} variant="outline" className="border-border bg-background/70 text-xs text-foreground/70 dark:border-white/12 dark:bg-white/5 dark:text-white/55">
            {tag}
          </Badge>
        ))}
      </div>

      {scenario.video_url ? (
        <video
          src={scenario.video_url}
          controls
          muted
          playsInline
          className="w-full rounded-xl bg-black"
          style={{ maxHeight: 160 }}
        />
      ) : (
        <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-white/12 bg-black/24">
          <Video className="size-6 text-white/28" />
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <Badge className={`text-xs ${statusColor}`}>
          {scenario.video_generation_status === "ready"
            ? "Video ready"
            : scenario.video_generation_status === "processing"
              ? "Generating…"
              : scenario.video_generation_status === "failed"
                ? "Generation failed"
                : "No video yet"}
        </Badge>

        {scenario.video_generation_status !== "processing" && scenario.video_generation_status !== "ready" ? (
          <Button
            size="sm"
            variant="outline"
            className="border-border bg-background/70 text-foreground hover:bg-muted dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
            onClick={onGenerate}
            disabled={isBusy}
          >
            {isBusy ? <LoaderCircle className="mr-1 size-3 animate-spin" /> : <Clapperboard className="mr-1 size-3" />}
            Generate
          </Button>
        ) : null}
      </div>

      {scenario.video_generated_at ? (
        <p className="text-xs text-muted-foreground dark:text-white/42">{formatRelativeDate(scenario.video_generated_at)}</p>
      ) : null}
    </div>
  )
}
