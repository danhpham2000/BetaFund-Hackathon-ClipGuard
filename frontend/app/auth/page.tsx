"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, LoaderCircle, LockKeyhole, UserRoundCog, Users } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { AuthResponse, ProfileRole, apiFetch } from "@/lib/clipguard"
import { readStoredSession, writeStoredSession } from "@/lib/session"

type AuthMode = "login" | "signup"

export default function AuthPage() {
  const router = useRouter()

  const [mode, setMode] = useState<AuthMode>("login")
  const [role, setRole] = useState<ProfileRole>("manager")
  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [managerEmail, setManagerEmail] = useState("")
  const [workerRole, setWorkerRole] = useState("Forklift Operator")
  const [zone, setZone] = useState("Dock 3")
  const [phone, setPhone] = useState("")
  const [imessageContact, setImessageContact] = useState("")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const session = readStoredSession()
    if (session) {
      if (session.profile?.role === "manager") {
        router.replace("/manager")
        return
      }
      if (session.profile?.role === "worker") {
        router.replace("/worker")
        return
      }
      if (session.profileMissing) {
        router.replace("/auth/complete-profile")
        return
      }
      return
    }

    const params = new URLSearchParams(window.location.search)
    const initialMode = params.get("mode")
    const initialRole = params.get("role")

    if (initialMode === "login" || initialMode === "signup") {
      setMode(initialMode)
    }

    if (initialRole === "manager" || initialRole === "worker") {
      setRole(initialRole)
    }
  }, [router])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)
    setIsSubmitting(true)

    try {
      if (mode === "login") {
        const data = await apiFetch<AuthResponse>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        })
        writeStoredSession(data)
        if (data.profile?.role === "manager") {
          router.replace("/manager")
          return
        }
        if (data.profile?.role === "worker") {
          router.replace("/worker")
          return
        }
        router.replace("/auth/complete-profile")
        return
      }

      const signup = await apiFetch<{ nextStep: string }>("/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          displayName,
          role,
          managerEmail: role === "worker" ? managerEmail : undefined,
          workerRole: role === "worker" ? workerRole : undefined,
          zone: role === "worker" ? zone : undefined,
          phone: role === "worker" ? phone : undefined,
          imessageContact: role === "worker" ? imessageContact : undefined,
        }),
      })

      setSuccessMessage(signup.nextStep)
      setMode("login")
      setPassword("")
    } catch (error) {
      setErrorMessage(asMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 lg:grid lg:grid-cols-[0.92fr_1.08fr]">
        <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
          <CardHeader className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground dark:text-white/70 dark:hover:text-white">
                <ArrowLeft className="size-4" />
                Back to landing page
              </Link>
            </div>
            <div className="space-y-3">
              <Badge className="bg-[#d7ff68] text-[#172400]">Secure role-based access</Badge>
              <CardTitle className="text-4xl leading-tight">
                Sign in to the portal that matches your job on the floor.
              </CardTitle>
              <CardDescription className="text-base leading-7 text-muted-foreground dark:text-white/70">
                Managers control onboarding, approvals, and SOP oversight. Workers get a focused submission
                experience with only the fields needed to send warehouse footage.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4">
            <RoleExplainer
              title="Manager workspace"
              description="Approve workers, ingest SOPs, review flagged clips, and close the coaching loop."
              icon={UserRoundCog}
            />
            <RoleExplainer
              title="Worker portal"
              description="Upload a clip, keep iMessage contact details current, and track approval status."
              icon={Users}
            />
            <RoleExplainer
              title="Butterbase identity"
              description="Authentication is app-scoped, so each account maps cleanly to a ClipGuard role profile."
              icon={LockKeyhole}
            />
          </CardContent>
        </Card>

        <Card className="border-border bg-card/88 text-card-foreground dark:border-white/10 dark:bg-white/7 dark:text-white">
          <CardHeader className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="outline" className="border-border bg-background/70 text-muted-foreground dark:border-white/15 dark:bg-white/5 dark:text-white/72">
                {mode === "login" ? "Sign In" : "Create account"}
              </Badge>
              <div className="flex gap-2 rounded-full border border-border bg-background/70 p-1 dark:border-white/10 dark:bg-black/20">
                <Button
                  type="button"
                  size="sm"
                  variant={mode === "login" ? "default" : "ghost"}
                  className={mode === "login" ? "bg-foreground text-background hover:bg-foreground/90 dark:bg-white dark:text-[#081214] dark:hover:bg-white/90" : "text-foreground dark:text-white"}
                  onClick={() => setMode("login")}
                >
                  Log in
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={mode === "signup" ? "default" : "ghost"}
                  className={mode === "signup" ? "bg-foreground text-background hover:bg-foreground/90 dark:bg-white dark:text-[#081214] dark:hover:bg-white/90" : "text-foreground dark:text-white"}
                  onClick={() => setMode("signup")}
                >
                  Sign up
                </Button>
              </div>
            </div>
            <div>
              <CardTitle>{mode === "login" ? "Access your portal" : "Create a ClipGuard account"}</CardTitle>
              <CardDescription className="text-muted-foreground dark:text-white/70">
                {mode === "login"
                  ? "Use the credentials tied to your manager or worker profile."
                  : "Workers should sign up with the manager email that owns their team."}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form className="grid gap-5" onSubmit={handleSubmit}>
              {mode === "signup" ? (
                <>
                  <div className="grid gap-3">
                    <Label>Account role</Label>
                    <RadioGroup
                      value={role}
                      onValueChange={(value) => setRole(value as ProfileRole)}
                      className="grid gap-3 sm:grid-cols-2"
                    >
                      <label className="rounded-3xl border border-border bg-background/65 p-4 dark:border-white/10 dark:bg-black/20">
                        <div className="flex items-start gap-3">
                          <RadioGroupItem value="manager" id="role-manager" className="mt-1" />
                          <div>
                            <p className="font-medium">Manager</p>
                            <p className="mt-1 text-sm leading-6 text-muted-foreground dark:text-white/68">
                              Oversees workers, procedures, and final approvals.
                            </p>
                          </div>
                        </div>
                      </label>
                      <label className="rounded-3xl border border-border bg-background/65 p-4 dark:border-white/10 dark:bg-black/20">
                        <div className="flex items-start gap-3">
                          <RadioGroupItem value="worker" id="role-worker" className="mt-1" />
                          <div>
                            <p className="font-medium">Worker</p>
                            <p className="mt-1 text-sm leading-6 text-muted-foreground dark:text-white/68">
                              Submits footage from the warehouse and receives coaching.
                            </p>
                          </div>
                        </div>
                      </label>
                    </RadioGroup>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="displayName">Full name</Label>
                    <Input
                      id="displayName"
                      value={displayName}
                      onChange={(event) => setDisplayName(event.target.value)}
                      className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                      required
                    />
                  </div>
                </>
              ) : null}

              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                  required
                />
              </div>

              {mode === "signup" && role === "worker" ? (
                <>
                  <div className="grid gap-2">
                    <Label htmlFor="managerEmail">Manager email</Label>
                    <Input
                      id="managerEmail"
                      type="email"
                      value={managerEmail}
                      onChange={(event) => setManagerEmail(event.target.value)}
                      className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                      required
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="workerRole">Worker role</Label>
                      <Input
                        id="workerRole"
                        value={workerRole}
                        onChange={(event) => setWorkerRole(event.target.value)}
                        className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="zone">Zone</Label>
                      <Input
                        id="zone"
                        value={zone}
                        onChange={(event) => setZone(event.target.value)}
                        className="border-border bg-background/70 text-foreground dark:border-white/10 dark:bg-black/20 dark:text-white"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="phone">Phone number</Label>
                      <Input
                        id="phone"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        className="border-white/10 bg-black/20 text-white"
                        placeholder="+1 415 555 0100"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="imessageContact">Preferred iMessage contact</Label>
                      <Input
                        id="imessageContact"
                        value={imessageContact}
                        onChange={(event) => setImessageContact(event.target.value)}
                        className="border-white/10 bg-black/20 text-white"
                        placeholder="email or phone if different"
                      />
                    </div>
                  </div>
                </>
              ) : null}

              {errorMessage ? (
                <Alert className="border-red-400/30 bg-red-500/10 text-white">
                  <AlertTitle>Authentication failed</AlertTitle>
                  <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
              ) : null}

              {successMessage ? (
                <Alert className="border-[#9ef1d8]/30 bg-[#9ef1d8]/10 text-white">
                  <AlertTitle>Account ready</AlertTitle>
                  <AlertDescription>{successMessage}</AlertDescription>
                </Alert>
              ) : null}

              <Button type="submit" className="bg-[#d7ff68] text-[#142000] hover:bg-[#c8ef58]" disabled={isSubmitting}>
                {isSubmitting ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : null}
                {mode === "login" ? "Sign in" : "Create account"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

function RoleExplainer({
  title,
  description,
  icon: Icon,
}: {
  title: string
  description: string
  icon: typeof LockKeyhole
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-black/18 p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-white/8">
          <Icon className="size-5 text-[#9ef1d8]" />
        </div>
        <div>
          <p className="font-medium">{title}</p>
          <p className="mt-1 text-sm leading-6 text-white/68">{description}</p>
        </div>
      </div>
    </div>
  )
}

function asMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  return typeof error === "string" ? error : "Something went wrong."
}
