"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { ProfileRole, apiFetch } from "@/lib/clipguard"
import { readStoredSession, writeStoredSession } from "@/lib/session"

type CompleteProfileResponse = {
  user: {
    id: string
    email: string
    email_verified: boolean
    display_name: string | null
    avatar_url: string | null
  }
  profile: {
    id: string
    role: ProfileRole
  }
  nextStep: string
}

export default function CompleteProfilePage() {
  const router = useRouter()
  const [role, setRole] = useState<ProfileRole>("manager")
  const [displayName, setDisplayName] = useState("")
  const [managerEmail, setManagerEmail] = useState("")
  const [workerRole, setWorkerRole] = useState("Forklift Operator")
  const [zone, setZone] = useState("Dock 3")
  const [phone, setPhone] = useState("")
  const [imessageContact, setImessageContact] = useState("")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const session = readStoredSession()
    if (!session) {
      router.replace("/auth")
      return
    }

    if (session.profile?.role === "manager") {
      router.replace("/manager")
      return
    }

    if (session.profile?.role === "worker") {
      router.replace("/worker")
      return
    }

    setDisplayName(session.user.display_name ?? "")
  }, [router])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setIsSubmitting(true)

    try {
      const session = readStoredSession()
      if (!session?.accessToken) {
        throw new Error("Session expired. Please log in again.")
      }

      const data = await apiFetch<CompleteProfileResponse>(
        "/auth/complete-profile",
        {
          method: "POST",
          body: JSON.stringify({
            role,
            displayName: displayName || undefined,
            managerEmail: role === "worker" ? managerEmail : undefined,
            workerRole: role === "worker" ? workerRole : undefined,
            zone: role === "worker" ? zone : undefined,
            phone: role === "worker" ? phone : undefined,
            imessageContact: role === "worker" ? imessageContact : undefined,
          }),
        },
        session.accessToken,
      )

      writeStoredSession({
        ...session,
        user: data.user,
        profile: data.profile as typeof session.profile,
        profileMissing: false,
      })

      router.replace(data.profile.role === "manager" ? "/manager" : "/worker")
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to complete profile setup")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl items-center px-4 py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Complete your ClipGuard profile</CardTitle>
          <CardDescription>
            Your account exists, but it is not linked to a ClipGuard role yet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-2">
              <Label>Role</Label>
              <RadioGroup value={role} onValueChange={(v) => setRole(v as ProfileRole)} className="grid gap-3 sm:grid-cols-2">
                <label className="rounded-xl border p-3">
                  <div className="flex items-start gap-3">
                    <RadioGroupItem value="manager" id="complete-role-manager" className="mt-1" />
                    <div>
                      <p className="font-medium">Manager</p>
                      <p className="text-sm text-muted-foreground">Oversees workers and reviews submissions.</p>
                    </div>
                  </div>
                </label>
                <label className="rounded-xl border p-3">
                  <div className="flex items-start gap-3">
                    <RadioGroupItem value="worker" id="complete-role-worker" className="mt-1" />
                    <div>
                      <p className="font-medium">Worker</p>
                      <p className="text-sm text-muted-foreground">Submits safety videos for review.</p>
                    </div>
                  </div>
                </label>
              </RadioGroup>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="displayName">Display name</Label>
              <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>

            {role === "worker" ? (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="managerEmail">Manager email</Label>
                  <Input id="managerEmail" type="email" value={managerEmail} onChange={(e) => setManagerEmail(e.target.value)} required />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="workerRole">Worker role</Label>
                    <Input id="workerRole" value={workerRole} onChange={(e) => setWorkerRole(e.target.value)} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="zone">Zone</Label>
                    <Input id="zone" value={zone} onChange={(e) => setZone(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="imessageContact">iMessage contact</Label>
                    <Input id="imessageContact" value={imessageContact} onChange={(e) => setImessageContact(e.target.value)} />
                  </div>
                </div>
              </>
            ) : null}

            {errorMessage ? (
              <Alert>
                <AlertTitle>Setup failed</AlertTitle>
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            ) : null}

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Completing profile..." : "Complete profile"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
