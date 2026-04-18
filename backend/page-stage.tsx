"use client"

import { useEffect, useState } from "react"
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  MessageSquareMore,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Video,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

type ProcedureStep = {
  id: string
  step_order: number
  label: string
  evidence_type: string
  severity_if_missing: string
}

type ProcedureResponse = {
  procedure: {
    id: string
    title: string
    parsing_status: string
    source_status: string
  }
  steps: ProcedureStep[]
  nextAction?: string
}

type Scenario = {
  id: string
  scenario_code: string
  title: string
  description: string
  risk_level: string
  tags: string[]
}

type StepResult = {
  step_id: string
  label: string
  status: "passed" | "failed" | "uncertain"
  confidence: number
  evidence_timestamp: string | null
  verification_status: string
}

type Violation = {
  label: string
  severity: string
  timestamp: string | null
  reason: string
}

type TrainingPayload = {
  id: string
  title: string
  message: string
  delivery_status: string
  delivery_channel: string
  delivery_response: Record<string, unknown>
  quiz: Array<{
    question: string
    options: string[]
    correct_answer: string
  }>
}

type ReportResponse = {
  report: {
    id: string
    overall_score: number
    risk_level: string
    summary: string
    verification_status: string
    step_results: StepResult[]
    violation_list: Violation[]
    recommended_action: string
  }
  trainingPayload: TrainingPayload | null
}

type SubmissionResponse = {
  submission: {
    id: string
    submission_code: string
  }
  warnings: string[]
}

type DemoAssetsResponse = {
  procedureTitle: string
  procedureRole: string
  sopText: string
  assets: Array<{
    kind: "sop_pdf" | "worker_video"
    filename: string
    contentType: string
    sizeBytes: number
    durationSeconds?: number
  }>
}

type MessagingCapabilities = {
  photonConfigured: boolean
  photonApiUrlConfigured: boolean
  supportedChannels: string[]
  defaultFrom: string | null
}

type MessagingTestResponse = {
  channel: string
  to: string
  result: {
    status: "sent" | "skipped" | "failed"
    provider: string
    details: Record<string, unknown>
  }
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:4000/api"

export default function Page() {
  const [procedureTitle, setProcedureTitle] = useState("Forklift Pre-Operation Safety Check")
  const [procedureRole, setProcedureRole] = useState("Forklift Operator")
  const [sopText, setSopText] = useState(
    "1. Wear high-visibility vest before operating the forklift.\n2. Inspect the forklift exterior and forks for visible damage.\n3. Check brakes before movement.\n4. Confirm the aisle and path are clear before driving."
  )
  const [sopFile, setSopFile] = useState<File | null>(null)

  const [workerName, setWorkerName] = useState("Carlos")
  const [workerExternalId, setWorkerExternalId] = useState("worker_123")
  const [workerRole, setWorkerRole] = useState("Forklift Operator")
  const [workerZone, setWorkerZone] = useState("Dock 3")
  const [phone, setPhone] = useState("")
  const [imessageContact, setImessageContact] = useState("")
  const [videoFile, setVideoFile] = useState<File | null>(null)

  const [procedureResult, setProcedureResult] = useState<ProcedureResponse | null>(null)
  const [submission, setSubmission] = useState<SubmissionResponse["submission"] | null>(null)
  const [reportResult, setReportResult] = useState<ReportResponse | null>(null)
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [demoAssets, setDemoAssets] = useState<DemoAssetsResponse | null>(null)
  const [messagingCapabilities, setMessagingCapabilities] = useState<MessagingCapabilities | null>(null)
  const [lastChannelCheck, setLastChannelCheck] = useState<MessagingTestResponse | null>(null)

  const [isLoadingScenarios, setIsLoadingScenarios] = useState(true)
  const [isIngesting, setIsIngesting] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [isRunningDemo, setIsRunningDemo] = useState(false)
  const [testingChannel, setTestingChannel] = useState<"imessage" | null>(null)
  const [statusMessage, setStatusMessage] = useState("Connect the SOP, the worker clip, and the coaching channel.")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadScenarios() {
      try {
        const [scenarioResponse, demoResponse, capabilityResponse] = await Promise.all([
          fetch(`${API_BASE}/synthetic-scenarios`),
          fetch(`${API_BASE}/demo/assets`),
          fetch(`${API_BASE}/messaging/capabilities`),
        ])

        if (!scenarioResponse.ok) {
          throw new Error(`Could not load scenarios (${scenarioResponse.status})`)
        }
        if (!demoResponse.ok) {
          throw new Error(`Could not load demo assets (${demoResponse.status})`)
        }
        if (!capabilityResponse.ok) {
          throw new Error(`Could not load messaging capabilities (${capabilityResponse.status})`)
        }

        const [scenarioData, demoData, capabilityData] = await Promise.all([
          scenarioResponse.json() as Promise<Scenario[]>,
          demoResponse.json() as Promise<DemoAssetsResponse>,
          capabilityResponse.json() as Promise<MessagingCapabilities>,
        ])
        if (!cancelled) {
          setScenarios(scenarioData)
          setDemoAssets(demoData)
          setMessagingCapabilities(capabilityData)
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(asMessage(error))
        }
      } finally {
        if (!cancelled) {
          setIsLoadingScenarios(false)
        }
      }
    }

    void loadScenarios()

    return () => {
      cancelled = true
    }
  }, [])

  const progressValue = reportResult?.trainingPayload?.delivery_status === "sent"
    ? 100
    : reportResult
      ? 82
      : procedureResult
        ? 44
        : 8

  async function handleIngestProcedure() {
    setIsIngesting(true)
    setErrorMessage(null)
    setStatusMessage("Uploading SOP to Butterbase and extracting ordered steps.")

    try {
      let sopObjectId: string | undefined

      if (sopFile) {
        sopObjectId = await uploadFileThroughBackend("sop_pdf", sopFile)
      }

      const response = await fetch(`${API_BASE}/procedures/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: procedureTitle,
          role: procedureRole,
          sopText,
          sopObjectId,
        }),
      })

      if (!response.ok) {
        throw new Error(await readError(response))
      }

      const data = (await response.json()) as ProcedureResponse
      setProcedureResult(data)
      setStatusMessage(
        data.steps.length
          ? `Procedure ready with ${data.steps.length} extracted steps.`
          : data.nextAction ?? "Procedure saved and waiting on text fallback."
      )
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setIsIngesting(false)
    }
  }

  async function handleAnalyze() {
    if (!procedureResult?.procedure.id) {
      setErrorMessage("Ingest the SOP first so the backend has a procedure to match against.")
      return
    }

    if (!videoFile) {
      setErrorMessage("Choose a worker MP4 clip before analysis.")
      return
    }

    setIsAnalyzing(true)
    setErrorMessage(null)
    setStatusMessage("Uploading clip, creating the submission, and generating the compliance report.")

    try {
      const videoObjectId = await uploadFileThroughBackend("worker_video", videoFile)
      const videoDurationSeconds = await readVideoDuration(videoFile)

      const createSubmissionResponse = await fetch(`${API_BASE}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerExternalId,
          workerName,
          role: workerRole,
          zone: workerZone,
          phone,
          imessageContact,
          deliveryChannel: "imessage",
          procedureId: procedureResult.procedure.id,
          videoObjectId,
          videoFilename: videoFile.name,
          videoDurationSeconds,
        }),
      })

      if (!createSubmissionResponse.ok) {
        throw new Error(await readError(createSubmissionResponse))
      }

      const submissionData = (await createSubmissionResponse.json()) as SubmissionResponse
      setSubmission(submissionData.submission)

      const analyzeResponse = await fetch(
        `${API_BASE}/submissions/${submissionData.submission.id}/analyze`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      )

      if (!analyzeResponse.ok) {
        throw new Error(await readError(analyzeResponse))
      }

      const reportData = (await analyzeResponse.json()) as {
        report: ReportResponse["report"]
        trainingPayload: TrainingPayload | null
      }
      setReportResult(reportData)
      setStatusMessage(
        reportData.trainingPayload?.delivery_status === "sent"
          ? "Report generated and coaching sent."
          : "Report generated. Coaching payload is ready for delivery."
      )
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setIsAnalyzing(false)
    }
  }

  async function handleSendCoaching() {
    if (!submission?.id) {
      setErrorMessage("Analyze a submission first so there is a report to deliver.")
      return
    }

    setIsSending(true)
    setErrorMessage(null)
    setStatusMessage("Sending corrective coaching over iMessage.")

    try {
      const response = await fetch(`${API_BASE}/submissions/${submission.id}/send-coaching`, {
        method: "POST",
      })

      if (!response.ok) {
        throw new Error(await readError(response))
      }

      const data = (await response.json()) as { trainingPayload: TrainingPayload }
      setReportResult((current) =>
        current
          ? {
              ...current,
              trainingPayload: data.trainingPayload,
            }
          : current
      )
      setStatusMessage(`Coaching dispatch updated for ${data.trainingPayload.delivery_channel}.`)
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setIsSending(false)
    }
  }

  async function handleRunDemo() {
    setIsRunningDemo(true)
    setErrorMessage(null)
    setStatusMessage("Running the one-click demo with the bundled SOP and Butterbase-safe sample clip.")

    try {
      const response = await fetch(`${API_BASE}/demo/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerName,
          workerExternalId,
          phone,
          imessageContact,
          zone: workerZone,
          deliveryChannel: "imessage",
        }),
      })

      if (!response.ok) {
        throw new Error(await readError(response))
      }

      const data = (await response.json()) as {
        procedure: ProcedureResponse
        submission: SubmissionResponse
        analysis: {
          report: ReportResponse["report"]
          trainingPayload: TrainingPayload | null
        }
      }

      setProcedureResult(data.procedure)
      setSubmission(data.submission.submission)
      setReportResult(data.analysis)
      setStatusMessage(
        data.analysis.trainingPayload?.delivery_status === "sent"
          ? "One-click demo completed and coaching was sent."
          : "One-click demo completed. Report is ready and coaching status is updated."
      )
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setIsRunningDemo(false)
    }
  }

  async function handleCheckChannel() {
    const target = resolveTargetContact(phone, imessageContact)
    if (!target) {
      setErrorMessage("Add an iMessage handle or phone number before testing iMessage.")
      return
    }

    setTestingChannel("imessage")
    setErrorMessage(null)
    setStatusMessage("Checking iMessage delivery with Photon.")

    try {
      const response = await fetch(`${API_BASE}/messaging/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "imessage",
          to: target,
        }),
      })

      if (!response.ok) {
        throw new Error(await readError(response))
      }

      const data = (await response.json()) as MessagingTestResponse
      setLastChannelCheck(data)
      setStatusMessage(
        data.result.status === "sent"
          ? "iMessage test message sent successfully."
          : `iMessage check returned ${data.result.status}. Review the provider details below.`
      )
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setTestingChannel(null)
    }
  }

  function useDemoUnsafe() {
    setWorkerName("Carlos")
    setWorkerExternalId("worker_unsafe_demo")
    setWorkerRole("Forklift Operator")
    setWorkerZone("Dock 3")
    setPhone("")
    setImessageContact("")
    if (demoAssets) {
      setProcedureTitle(demoAssets.procedureTitle)
      setProcedureRole(demoAssets.procedureRole)
      setSopText(demoAssets.sopText)
    }
    setStatusMessage("Unsafe demo preset loaded. Choose the sample unsafe clip and run analysis.")
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.12),_transparent_24%),linear-gradient(180deg,_#112124_0%,_#071214_52%,_#061013_100%)] text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/6 shadow-[0_24px_80px_rgba(0,0,0,0.25)] backdrop-blur-xl">
          <div className="grid gap-0 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="relative space-y-6 p-8 sm:p-10">
              <div className="absolute inset-y-0 right-0 hidden w-px bg-white/10 lg:block" />
              <div className="flex flex-wrap gap-2">
                <Badge className="bg-[#d7ff68] text-[#172400]">Butterbase Backend Live</Badge>
                <Badge variant="outline" className="border-white/15 bg-transparent text-white/70">
                  IonRouter + Photon Ready
                </Badge>
              </div>
              <div className="max-w-2xl space-y-4">
                <p className="font-mono text-xs uppercase tracking-[0.32em] text-[#9ac7c2]">
                  ClipGuard Lite
                </p>
                <h1 className="text-4xl leading-tight font-semibold text-white sm:text-5xl">
                  Verified warehouse coaching from SOPs, worker clips, and a phone-number delivery loop.
                </h1>
                <p className="max-w-xl text-base leading-7 text-white/72 sm:text-lg">
                  Upload the SOP, run the worker video against extracted safety steps, and deliver
                  corrective coaching over iMessage from one interface.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <StatusPill label="Procedure" value={procedureResult ? "Loaded" : "Pending"} />
                <StatusPill label="Submission" value={submission ? "Created" : "Not started"} />
                <StatusPill
                  label="Delivery"
                  value={reportResult?.trainingPayload?.delivery_status ?? "Draft"}
                />
              </div>

              <div className="space-y-3 rounded-[1.5rem] border border-white/10 bg-black/20 p-5">
                <div className="flex items-center justify-between text-sm text-white/70">
                  <span>Workflow confidence</span>
                  <span>{progressValue}%</span>
                </div>
                <Progress value={progressValue} className="h-2 bg-white/10" />
                <p className="text-sm leading-6 text-white/72">{statusMessage}</p>
              </div>

              <div className="grid gap-3 rounded-[1.5rem] border border-white/10 bg-black/20 p-5 md:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-3">
                  <p className="text-sm font-medium text-white">One-click demo</p>
                  <p className="text-sm leading-6 text-white/62">
                    The backend can preload the bundled SOP PDF and compressed demo clip from
                    <span className="font-mono text-white/84"> backend/src/data </span>
                    and run the full Butterbase workflow without manual uploads.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {demoAssets?.assets.map((asset) => (
                      <Badge
                        key={asset.filename}
                        variant="outline"
                        className="border-white/12 bg-transparent text-white/74"
                      >
                        {asset.filename}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col justify-between gap-3">
                  <div className="rounded-[1rem] border border-white/10 bg-white/6 p-3 text-sm text-white/68">
                    Photon config:{" "}
                    <span className="font-medium text-white">
                      {messagingCapabilities?.photonConfigured ? "loaded" : "missing"}
                    </span>
                    <br />
                    Photon HTTP path:{" "}
                    <span className="font-medium text-white">
                      {messagingCapabilities?.photonApiUrlConfigured ? "available" : "missing"}
                    </span>
                  </div>
                  <Button onClick={handleRunDemo} disabled={isRunningDemo}>
                    {isRunningDemo ? <LoaderCircle className="animate-spin" /> : <CheckCircle2 />}
                    Run one-click demo
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid gap-4 bg-black/15 p-8 sm:p-10">
              <PipelineStep
                icon={Upload}
                title="1. Ingest SOP"
                description="Upload a PDF to Butterbase and add fallback text so ordered safety steps can be extracted."
              />
              <PipelineStep
                icon={Video}
                title="2. Analyze clip"
                description="Attach a worker clip, validate the video asset, and compare observed evidence to the SOP."
              />
              <PipelineStep
                icon={MessageSquareMore}
                title="3. Deliver coaching"
                description="Send corrective guidance over iMessage using the worker’s handle or phone number."
              />
            </div>
          </div>
        </section>

        {errorMessage ? (
          <Alert variant="destructive" className="border-destructive/40 bg-[#2c1717]/80 text-white">
            <AlertTriangle />
            <AlertTitle>Action blocked</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
          <div className="grid gap-6">
            <Card className="border border-white/10 bg-white/6 text-white shadow-none backdrop-blur-sm">
              <CardHeader>
                <CardTitle>SOP ingestion</CardTitle>
                <CardDescription className="text-white/60">
                  Paste the canonical SOP text even if you also upload the PDF. That keeps the
                  backend resilient when PDF parsing is noisy.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <FieldBlock label="Procedure title">
                  <Input
                    value={procedureTitle}
                    onChange={(event) => setProcedureTitle(event.target.value)}
                    className="border-white/10 bg-black/20 text-white"
                  />
                </FieldBlock>
                <FieldBlock label="Role">
                  <Input
                    value={procedureRole}
                    onChange={(event) => setProcedureRole(event.target.value)}
                    className="border-white/10 bg-black/20 text-white"
                  />
                </FieldBlock>
                <FieldBlock label="SOP PDF">
                  <Input
                    type="file"
                    accept="application/pdf"
                    onChange={(event) => setSopFile(event.target.files?.[0] ?? null)}
                    className="border-white/10 bg-black/20 text-white"
                  />
                </FieldBlock>
                <FieldBlock label="Fallback SOP text">
                  <Textarea
                    value={sopText}
                    onChange={(event) => setSopText(event.target.value)}
                    className="min-h-48 border-white/10 bg-black/20 text-white"
                  />
                </FieldBlock>
              </CardContent>
              <CardFooter className="flex flex-wrap gap-3">
                <Button onClick={handleIngestProcedure} disabled={isIngesting}>
                  {isIngesting ? <LoaderCircle className="animate-spin" /> : <Upload />}
                  Extract steps
                </Button>
                <Button variant="outline" onClick={useDemoUnsafe} className="border-white/15 bg-transparent text-white hover:bg-white/8">
                  Load unsafe demo preset
                </Button>
              </CardFooter>
            </Card>

            <Card className="border border-white/10 bg-[#09161b] text-white shadow-none">
              <CardHeader>
                <CardTitle>Worker submission</CardTitle>
                <CardDescription className="text-white/60">
                  Use the worker phone number as the fallback delivery anchor. A dedicated iMessage
                  handle can override it when needed.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FieldBlock label="Worker name">
                    <Input
                      value={workerName}
                      onChange={(event) => setWorkerName(event.target.value)}
                      className="border-white/10 bg-black/20 text-white"
                    />
                  </FieldBlock>
                  <FieldBlock label="Worker id">
                    <Input
                      value={workerExternalId}
                      onChange={(event) => setWorkerExternalId(event.target.value)}
                      className="border-white/10 bg-black/20 text-white"
                    />
                  </FieldBlock>
                  <FieldBlock label="Role">
                    <Input
                      value={workerRole}
                      onChange={(event) => setWorkerRole(event.target.value)}
                      className="border-white/10 bg-black/20 text-white"
                    />
                  </FieldBlock>
                  <FieldBlock label="Zone">
                    <Input
                      value={workerZone}
                      onChange={(event) => setWorkerZone(event.target.value)}
                      className="border-white/10 bg-black/20 text-white"
                    />
                  </FieldBlock>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FieldBlock label="Phone number">
                    <Input
                      placeholder="+1 415 555 0199"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      className="border-white/10 bg-black/20 text-white"
                    />
                  </FieldBlock>
                  <FieldBlock label="Dedicated iMessage handle">
                    <Input
                      placeholder="Optional if it differs from the phone number"
                      value={imessageContact}
                      onChange={(event) => setImessageContact(event.target.value)}
                      className="border-white/10 bg-black/20 text-white"
                    />
                  </FieldBlock>
                </div>

                <div className="rounded-[1rem] border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/68">
                  Delivery channel is currently fixed to <span className="font-medium text-white">iMessage</span>.
                  The backend uses the dedicated iMessage handle first, then falls back to the phone number.
                </div>

                <FieldBlock label="Worker video">
                  <Input
                    type="file"
                    accept="video/mp4"
                    onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)}
                    className="border-white/10 bg-black/20 text-white"
                  />
                </FieldBlock>
              </CardContent>
              <CardFooter className="flex flex-wrap gap-3">
                <Button onClick={handleAnalyze} disabled={isAnalyzing || !procedureResult}>
                  {isAnalyzing ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}
                  Analyze submission
                </Button>
                <Button
                  variant="outline"
                  disabled={!reportResult || isSending}
                  onClick={handleSendCoaching}
                  className="border-white/15 bg-transparent text-white hover:bg-white/8"
                >
                  {isSending ? <LoaderCircle className="animate-spin" /> : <MessageSquareMore />}
                  Send coaching
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleCheckChannel()}
                  disabled={testingChannel !== null}
                  className="border-white/15 bg-transparent text-white hover:bg-white/8"
                >
                  {testingChannel === "imessage" ? <LoaderCircle className="animate-spin" /> : <MessageSquareMore />}
                  Check iMessage
                </Button>
              </CardFooter>
            </Card>

            <Card className="border border-white/10 bg-[#10171f] text-white shadow-none">
              <CardHeader>
                <CardTitle>Track 4 augmentation</CardTitle>
                <CardDescription className="text-white/60">
                  Synthetic failure scenarios stay visible in the same interface so the demo proves
                  sparse-data coverage, not just one golden clip.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                {isLoadingScenarios
                  ? Array.from({ length: 3 }).map((_, index) => (
                      <Skeleton key={index} className="h-20 rounded-2xl bg-white/8" />
                    ))
                  : scenarios.map((scenario) => (
                      <div
                        key={scenario.id}
                        className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium">{scenario.title}</p>
                            <p className="mt-1 text-sm leading-6 text-white/62">
                              {scenario.description}
                            </p>
                          </div>
                          <Badge className="bg-[#ffb85c] text-[#251100]">
                            {scenario.risk_level}
                          </Badge>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {scenario.tags.map((tag) => (
                            <Badge
                              key={`${scenario.id}-${tag}`}
                              variant="outline"
                              className="border-white/10 bg-transparent text-white/66"
                            >
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ))}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6">
            <Card className="border border-white/10 bg-white text-[#112124] shadow-[0_30px_80px_rgba(4,14,20,0.22)]">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-[#0e9c87] text-white">Verification-first report</Badge>
                  {reportResult ? (
                    <Badge variant="outline" className="border-[#112124]/10 text-[#112124]/65">
                      {reportResult.report.verification_status}
                    </Badge>
                  ) : null}
                </div>
                <CardTitle className="text-2xl">
                  {reportResult ? reportResult.report.summary : "No report yet"}
                </CardTitle>
                <CardDescription>
                  {reportResult
                    ? reportResult.report.recommended_action
                    : "Run the pipeline to see score, timestamps, confidence, and coaching payloads."}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6">
                <div className="grid gap-4 md:grid-cols-3">
                  <MetricCard
                    label="Compliance score"
                    value={reportResult ? `${reportResult.report.overall_score}` : "0"}
                    tone="teal"
                  />
                  <MetricCard
                    label="Risk level"
                    value={reportResult ? reportResult.report.risk_level : "pending"}
                    tone={reportResult?.report.risk_level === "high" ? "amber" : "teal"}
                  />
                  <MetricCard
                    label="Delivery status"
                    value={reportResult?.trainingPayload?.delivery_status ?? "draft"}
                    tone="slate"
                  />
                </div>

                <Separator />

                <section className="grid gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#466067]">
                      Extracted steps
                    </h2>
                    {procedureResult ? (
                      <span className="text-sm text-[#466067]">
                        {procedureResult.steps.length} ordered checks
                      </span>
                    ) : null}
                  </div>
                  <div className="grid gap-3">
                    {procedureResult?.steps.length ? (
                      procedureResult.steps.map((step) => (
                        <div
                          key={step.id}
                          className="flex items-start gap-4 rounded-[1.15rem] border border-[#112124]/8 bg-[#f7fbfb] px-4 py-3"
                        >
                          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#dff6f3] text-sm font-semibold text-[#0e6d63]">
                            {step.step_order}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium">{step.label}</p>
                            <p className="mt-1 text-sm text-[#58757b]">
                              Evidence: {step.evidence_type} · Missing severity: {step.severity_if_missing}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <EmptyState
                        icon={ShieldAlert}
                        title="Procedure not ingested yet"
                        description="The right-hand panel will populate once SOP ingestion completes."
                      />
                    )}
                  </div>
                </section>

                <Separator />

                <section className="grid gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#466067]">
                      Step-level findings
                    </h2>
                    {reportResult ? (
                      <span className="text-sm text-[#466067]">
                        {reportResult.report.violation_list.length} flagged issues
                      </span>
                    ) : null}
                  </div>

                  {reportResult ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Step</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Timestamp</TableHead>
                          <TableHead>Confidence</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reportResult.report.step_results.map((row) => (
                          <TableRow key={row.step_id}>
                            <TableCell className="max-w-[18rem] whitespace-normal font-medium">
                              {row.label}
                            </TableCell>
                            <TableCell>
                              <span
                                className={[
                                  "inline-flex rounded-full px-2 py-1 text-xs font-medium capitalize",
                                  row.status === "passed"
                                    ? "bg-[#dff6f3] text-[#0e6d63]"
                                    : row.status === "uncertain"
                                      ? "bg-[#fff3dd] text-[#8f5b00]"
                                      : "bg-[#fde4de] text-[#a33f22]",
                                ].join(" ")}
                              >
                                {row.status}
                              </span>
                            </TableCell>
                            <TableCell>{row.evidence_timestamp ?? "n/a"}</TableCell>
                            <TableCell>{Math.round(row.confidence * 100)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <EmptyState
                      icon={ShieldCheck}
                      title="No findings yet"
                      description="Analyzing a submission will populate the report table and the violation summary."
                    />
                  )}
                </section>

                <Separator />

                <section className="grid gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#466067]">
                      Coaching payload
                    </h2>
                    {reportResult?.trainingPayload ? (
                      <Badge className="bg-[#112124] text-white">
                        {reportResult.trainingPayload.delivery_channel}
                      </Badge>
                    ) : null}
                  </div>
                  {reportResult?.trainingPayload ? (
                    <div className="rounded-[1.3rem] border border-[#112124]/8 bg-[#f8faf9] p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-medium">{reportResult.trainingPayload.title}</p>
                          <p className="mt-1 text-sm text-[#58757b]">
                            Delivery status: {reportResult.trainingPayload.delivery_status}
                          </p>
                        </div>
                        <Button onClick={handleSendCoaching} disabled={isSending} size="sm">
                          {isSending ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
                          Push to worker
                        </Button>
                      </div>
                      <p className="mt-4 text-sm leading-7 text-[#213a41]">
                        {reportResult.trainingPayload.message}
                      </p>
                      <div className="mt-4 grid gap-2">
                        {reportResult.trainingPayload.quiz.map((item, index) => (
                          <div
                            key={`${item.question}-${index}`}
                            className="rounded-2xl border border-[#112124]/8 bg-white px-4 py-3"
                          >
                            <p className="text-sm font-medium">
                              {index + 1}. {item.question}
                            </p>
                            <p className="mt-1 text-sm text-[#58757b]">
                              Correct answer: {item.correct_answer}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <EmptyState
                      icon={MessageSquareMore}
                      title="Coaching payload pending"
                      description="Once a report exists, the worker-facing message and quiz will appear here."
                    />
                  )}
                </section>

                <Separator />

                <section className="grid gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#466067]">
                      Channel verification
                    </h2>
                    {lastChannelCheck ? (
                      <Badge className="bg-[#112124] text-white">
                        {lastChannelCheck.channel}
                      </Badge>
                    ) : null}
                  </div>
                  {lastChannelCheck ? (
                    <div className="rounded-[1.3rem] border border-[#112124]/8 bg-[#f8faf9] p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          className={
                            lastChannelCheck.result.status === "sent"
                              ? "bg-[#dff6f3] text-[#0e6d63]"
                              : lastChannelCheck.result.status === "failed"
                                ? "bg-[#fde4de] text-[#a33f22]"
                                : "bg-[#fff0d7] text-[#8f5b00]"
                          }
                        >
                          {lastChannelCheck.result.status}
                        </Badge>
                        <span className="text-sm text-[#58757b]">Target: {lastChannelCheck.to}</span>
                      </div>
                      <pre className="mt-4 overflow-x-auto rounded-2xl bg-[#112124] p-4 text-xs leading-6 text-[#d5ece7]">
                        {JSON.stringify(lastChannelCheck.result.details, null, 2)}
                      </pre>
                    </div>
                  ) : (
                    <EmptyState
                      icon={MessageSquareMore}
                      title="No channel check run yet"
                      description="Use the iMessage check button to verify the current delivery path independently from report generation."
                    />
                  )}
                </section>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  )

  async function uploadFileThroughBackend(kind: "sop_pdf" | "worker_video", file: File) {
    const uploadRequest = await fetch(`${API_BASE}/files/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        filename: file.name,
        contentType: file.type,
        sizeBytes: file.size,
      }),
    })

    if (!uploadRequest.ok) {
      throw new Error(await readError(uploadRequest))
    }

    const uploadData = (await uploadRequest.json()) as {
      uploadUrl: string
      objectId: string
    }

    // Direct browser-to-storage uploads keep large binaries out of the Nest server and line up
    // with the Butterbase storage model. The backend only brokers the presigned URL and durable
    // object id, which is exactly what we want for PDF and video uploads.
    const storageResponse = await fetch(uploadData.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": file.type,
      },
      body: file,
    })

    if (!storageResponse.ok) {
      throw new Error(`Storage upload failed with HTTP ${storageResponse.status}`)
    }

    return uploadData.objectId
  }
}

function FieldBlock({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-2">
      <Label className="text-white/72">{label}</Label>
      {children}
    </div>
  )
}

function PipelineStep({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof ShieldCheck
  title: string
  description: string
}) {
  return (
    <div className="rounded-[1.4rem] border border-white/10 bg-white/6 p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#d7ff68] text-[#172400]">
          <Icon className="size-5" />
        </div>
        <div className="space-y-1">
          <p className="font-medium text-white">{title}</p>
          <p className="text-sm leading-6 text-white/65">{description}</p>
        </div>
      </div>
    </div>
  )
}

function StatusPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.2rem] border border-white/10 bg-black/18 px-4 py-3">
      <p className="text-xs uppercase tracking-[0.18em] text-white/45">{label}</p>
      <p className="mt-2 text-lg font-medium text-white">{value}</p>
    </div>
  )
}

function MetricCard({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: "teal" | "amber" | "slate"
}) {
  const tones = {
    teal: "bg-[#dff6f3] text-[#0e6d63]",
    amber: "bg-[#fff0d7] text-[#8f5b00]",
    slate: "bg-[#eef3f4] text-[#27444b]",
  }[tone]

  return (
    <div className="rounded-[1.2rem] border border-[#112124]/8 bg-[#f8fbfb] p-4">
      <p className="text-sm text-[#58757b]">{label}</p>
      <div className="mt-3 flex items-center gap-3">
        <div className={`rounded-full px-3 py-1 text-sm font-semibold ${tones}`}>
          {value}
        </div>
      </div>
    </div>
  )
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof ShieldCheck
  title: string
  description: string
}) {
  return (
    <div className="rounded-[1.25rem] border border-dashed border-[#112124]/12 bg-[#f7fbfb] p-5 text-center">
      <Icon className="mx-auto size-5 text-[#466067]" />
      <p className="mt-3 font-medium text-[#112124]">{title}</p>
      <p className="mt-2 text-sm leading-6 text-[#58757b]">{description}</p>
    </div>
  )
}

function resolveTargetContact(phone: string, imessageContact: string) {
  return imessageContact.trim() || phone.trim() || null
}

async function readVideoDuration(file: File) {
  const url = URL.createObjectURL(file)

  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const media = document.createElement("video")
      media.preload = "metadata"
      media.onloadedmetadata = () => resolve(Math.round(media.duration))
      media.onerror = () => reject(new Error("Could not read the video duration"))
      media.src = url
    })

    return Number.isFinite(duration) ? duration : undefined
  } catch {
    return undefined
  } finally {
    URL.revokeObjectURL(url)
  }
}

function asMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unexpected error"
}

async function readError(response: Response) {
  const raw = await response.text()
  if (!raw.trim()) {
    return `Request failed with HTTP ${response.status}`
  }

  try {
    const parsed = JSON.parse(raw) as { message?: string }
    return parsed.message ?? raw
  } catch {
    return raw
  }
}
