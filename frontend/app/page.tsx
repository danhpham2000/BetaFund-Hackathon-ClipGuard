import Link from "next/link"
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ChevronRight,
  ShieldCheck,
  Video,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const features = [
  {
    title: "Warehouse footage verification",
    description: "Workers submit MP4 clips, ClipGuard compares each workflow step against the live SOP.",
    icon: Video,
  },
  {
    title: "Manager approval loop",
    description: "Managers approve workers, review flagged submissions, and close the corrective-action loop.",
    icon: Building2,
  },
  {
    title: "Fast coaching delivery",
    description: "Corrective guidance reaches workers quickly after footage has been reviewed and verified.",
    icon: BadgeCheck,
  },
]

const workflow = [
  "Managers onboard teams, upload SOPs, and approve worker access.",
  "Workers sign in, record a warehouse clip, and submit it from their portal.",
  "ClipGuard analyzes the footage against the SOP and drafts coaching automatically.",
  "Managers review exceptions, approve outcomes, and keep the safety record current.",
]

export default function HomePage() {
  return (
    <main className="min-h-screen text-foreground">
      <section className="border-b border-border bg-[radial-gradient(circle_at_top_left,_rgba(123,224,208,0.14),_transparent_28%),radial-gradient(circle_at_80%_0%,_rgba(255,214,142,0.18),_transparent_24%),linear-gradient(180deg,_rgba(247,245,239,0.96),_rgba(241,238,231,1))] dark:border-white/10 dark:bg-[radial-gradient(circle_at_top_left,_rgba(154,246,221,0.18),_transparent_28%),radial-gradient(circle_at_80%_0%,_rgba(255,211,130,0.18),_transparent_24%),linear-gradient(180deg,_rgba(7,19,20,0.98),_rgba(6,13,15,1))]">
        <div className="mx-auto flex max-w-7xl flex-col gap-16 px-4 py-8 sm:px-6 lg:px-8">
          <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-4">
                <div className="flex size-18 items-center justify-center rounded-[1.8rem] border border-border bg-card/80 shadow-[0_18px_40px_rgba(0,0,0,0.08)] dark:border-white/12 dark:bg-white/10 dark:shadow-[0_18px_40px_rgba(0,0,0,0.22)]">
                  <div className="flex size-12 items-center justify-center rounded-[1.2rem] bg-[#d7ff68] text-[#152100]">
                    <ShieldCheck className="size-6" />
                  </div>
                </div>
                <div>
                  <p className="font-mono text-base uppercase tracking-[0.42em] text-[#3d7e75] dark:text-[#9dd3c9]">ClipGuard Lite</p>
                  <p className="mt-1 text-xl font-medium text-foreground dark:text-white">Warehouse Safety Verification</p>
                </div>
              </div>
              <p className="mt-4 max-w-xl text-sm text-muted-foreground dark:text-white/64">
                SOP verification, worker coaching, and manager oversight for warehouse operations.
              </p>
            </div>
            <nav className="flex flex-wrap items-center gap-3">
              <Button asChild variant="ghost" className="text-foreground hover:bg-muted dark:text-white dark:hover:bg-white/10 dark:hover:text-white">
                <Link href="/auth?role=worker">Worker Sign In</Link>
              </Button>
              <Button asChild className="bg-[#d7ff68] text-[#112000] hover:bg-[#c6ef55]">
                <Link href="/auth?role=manager">
                  Manager Sign In
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </nav>
          </header>

          <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
            <div className="space-y-8">
              <div className="max-w-3xl space-y-5">
                <h1 className="text-5xl leading-[0.96] font-semibold tracking-[-0.04em] sm:text-6xl lg:text-[4.8rem]">
                  Safety verification for real warehouse teams.
                </h1>
                <p className="max-w-2xl text-xl leading-9 text-muted-foreground dark:text-white/72">
                  ClipGuard gives managers a control room for procedures, worker approvals, and flagged
                  incidents, while workers get a dedicated submission portal built for fast clip uploads and
                  immediate coaching.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" className="bg-[#d7ff68] text-[#152100] hover:bg-[#c7ef58]">
                  <Link href="/auth?mode=signup&role=manager">
                    Launch Manager Workspace
                    <ChevronRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-border bg-background/70 text-foreground hover:bg-muted dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                >
                  <Link href="/auth?mode=signup&role=worker">Create Worker Account</Link>
                </Button>
              </div>
            </div>

            <Card className="border-border bg-card/85 text-card-foreground shadow-[0_30px_90px_rgba(0,0,0,0.08)] backdrop-blur dark:border-white/10 dark:bg-white/8 dark:text-white dark:shadow-[0_30px_90px_rgba(0,0,0,0.28)]">
              <CardHeader className="space-y-3">
                <CardTitle className="text-2xl">Built for the handoff between field work and oversight.</CardTitle>
                <CardDescription className="text-muted-foreground dark:text-white/70">
                  Managers run intake, approval, and escalation. Workers focus on submitting footage and receiving
                  coaching without needing the full admin surface.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="rounded-3xl border border-border bg-background/65 p-4 dark:border-white/10 dark:bg-black/20">
                  <p className="font-mono text-xs uppercase tracking-[0.26em] text-muted-foreground dark:text-white/45">Manager workspace</p>
                  <p className="mt-2 text-sm leading-7 text-foreground/80 dark:text-white/78">
                    Upload SOPs, approve workers, review compliance outcomes, and keep action items visible.
                  </p>
                </div>
                <div className="rounded-3xl border border-border bg-background/65 p-4 dark:border-white/10 dark:bg-black/20">
                  <p className="font-mono text-xs uppercase tracking-[0.26em] text-muted-foreground dark:text-white/45">Worker portal</p>
                  <p className="mt-2 text-sm leading-7 text-foreground/80 dark:text-white/78">
                    Sign in, upload a warehouse clip, and receive verified corrective coaching through iMessage.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title} className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
              <CardHeader className="space-y-4">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-[#d7ff68]/16 text-[#d7ff68]">
                  <feature.icon className="size-5" />
                </div>
                <div className="space-y-2">
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription className="text-muted-foreground dark:text-white/68">{feature.description}</CardDescription>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-18 sm:px-6 lg:px-8">
        <Card className="border-border bg-card/85 text-card-foreground dark:border-white/10 dark:bg-white/5 dark:text-white">
          <CardHeader>
            <CardTitle>Operational workflow</CardTitle>
            <CardDescription className="text-muted-foreground dark:text-white/68">
              The product flow mirrors how a real safety team works day to day.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {workflow.map((step, index) => (
              <div key={step} className="flex gap-4 rounded-3xl border border-border bg-background/65 p-4 dark:border-white/10 dark:bg-black/18">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#9ef1d8]/12 text-[#9ef1d8]">
                  {index + 1}
                </div>
                <p className="text-sm leading-7 text-foreground/78 dark:text-white/76">{step}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      <section className="border-t border-border bg-background/50 dark:border-white/10 dark:bg-black/20">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 text-sm text-muted-foreground dark:text-white/62 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-[#9ef1d8]" />
            <span>Operational safety review with role-based access and submission workflows.</span>
          </div>
          <div className="flex items-center gap-2">
            <BadgeCheck className="size-4 text-[#d7ff68]" />
            <span>Managers approve and close the loop while workers stay focused on footage submission.</span>
          </div>
        </div>
      </section>
    </main>
  )
}
