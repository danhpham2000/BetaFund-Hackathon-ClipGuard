# ClipGuard Spec

## One-line summary

ClipGuard is a verified warehouse safety agent that ingests SOP PDFs and worker safety videos, detects compliance violations with evidence-backed reasoning, and delivers corrective coaching over iMessage. It bridges **Track 1: AI Video Agents for Vertical Industries** and **Track 4: Physical AI + Simulation** by combining real or representative worker video analysis with synthetic warehouse safety scenarios.

---

## Why this project

The hackathon rewards projects that combine:

* strong **track integration**
* visible **partner tooling mastery**
* meaningful **technical execution**
* real **venture-scale potential**

ClipGuard is designed to maximize all four.

### Track fit

* **Track 1:** domain-specific video agent for warehouse safety/compliance
* **Track 4:** synthetic warehouse failure scenarios used to improve or validate safety coverage where real labeled edge-case footage is limited

### Partner fit

* **Photon Spectrum:** worker-facing iMessage interface
* **Trae:** AI-native development workflow and proof screenshots
* **Butterbase:** backend, file storage, persistence, deployment
* **IonRouter:** multimodal SOP + frame analysis
* **MiroMind-inspired design:** verification-centric findings to reduce hallucinated compliance claims

---

## Product vision

Warehouse managers already have SOPs, checklists, and recurring safety workflows. They do not have a fast way to verify whether workers followed those procedures consistently using video evidence.

ClipGuard solves this by:

1. parsing warehouse SOPs into structured safety rules
2. analyzing worker-submitted video or representative footage
3. producing a verified compliance report with timestamps and confidence
4. sending corrective coaching to workers over iMessage
5. using synthetic unsafe scenarios to broaden test coverage and improve reliability

---

## Target users

### Primary user

* warehouse manager
* operations lead
* safety/compliance manager

### Secondary user

* worker receiving corrective guidance
* trainer or shift lead reviewing reports

---

## Core use case

A manager uploads a forklift safety SOP PDF and a short worker safety video. ClipGuard extracts the expected procedure, analyzes the video, verifies which steps were missed, generates a compliance report, and sends corrective coaching to the worker through iMessage.

---

## Problem statement

Current warehouse safety workflows are manual, inconsistent, and difficult to audit at scale.

Pain points:

* supervisors cannot review every worker submission manually
* edge-case failures are easy to miss
* training is repetitive and expensive
* reports are often inconsistent or not evidence-backed
* workers are not coached in the communication channels they already use

---

## MVP goals

The MVP should demonstrate a complete end-to-end workflow in under 3 minutes.

### MVP must do

* accept SOP PDF upload
* support text-paste fallback if PDF parsing fails
* accept one short worker video upload
* extract 3 to 5 ordered safety steps from the SOP
* analyze the video using sampled frames
* compare expected steps against observed evidence
* generate a compliance score and violation list
* attach timestamps/confidence/verification to each key finding
* send corrective coaching to worker via iMessage
* persist files and reports in backend storage
* show synthetic warehouse safety scenarios as Track 4 augmentation

### MVP should not do

* custom enterprise auth
* multi-organization account management
* extensive admin controls
* complicated analytics dashboards
* full certification workflows
* broad model fine-tuning pipeline
* live robotics simulation engine

---

## Demo story

### Opening

“ClipGuard turns warehouse SOPs and worker safety videos into verified compliance coaching over iMessage.”

### Demo flow

1. upload SOP PDF
2. show extracted safety checklist
3. upload worker video
4. show analysis in progress
5. display verified report with timestamps and confidence
6. click “Send to worker”
7. switch to iMessage and show corrective coaching + quiz
8. return to manager report with retraining requested
9. briefly show synthetic safety case gallery for Track 4 synergy

---

## Product features

### 1. SOP ingestion

#### Input

* PDF upload
* text-paste fallback
* demo SOP shortcut

#### Output

* structured steps
* severity per step
* evidence type per step

#### Example extracted steps

1. wear high-visibility vest
2. inspect forklift exterior
3. check brakes before movement
4. confirm path is clear

---

### 2. Worker video submission

#### Input

* one 10 to 20 second MP4 clip

#### Behavior

* save original upload
* extract sampled frames
* associate with one SOP/procedure

---

### 3. Multimodal compliance analysis

#### Responsibilities

* inspect sampled frames
* detect visible PPE and action cues
* compare observed evidence against expected SOP steps
* generate structured findings

#### Output

* overall score
* risk level
* per-step status
* violation summary
* evidence timestamps
* confidence values

---

### 4. Verification layer

This is the most important differentiator.

Every finding must be grounded in:

* an SOP step
* a timestamp or evidence frame
* a confidence value
* a verification status

#### Goal

Reduce unsupported or hallucinated compliance findings.

#### Example finding

```json
{
  "finding": "Brake check not observed before movement",
  "matched_step": "Check brakes before movement",
  "timestamp": "00:09",
  "confidence": 0.81,
  "verification_status": "verified_against_sop_and_video_frames"
}
```

---

### 5. Corrective coaching

#### Output

* short worker-friendly explanation
* 2 to 3 question quiz
* recommendation to resubmit or retrain

#### Example

* “You missed two critical steps: safety vest and brake inspection.”
* “Please review the procedure before operating again.”

---

### 6. Photon iMessage experience

#### Worker can text

* What did I miss?
* Quiz me
* Show me the correct steps

#### Agent replies with

* missed steps
* corrective summary
* mini quiz
* resubmission request

---

### 7. Synthetic safety scenarios

This is the Track 4 layer.

ClipGuard will include a small set of synthetic or simulated unsafe warehouse scenarios such as:

* blocked aisle
* missing safety vest
* unstable pallet stack
* skipped brake check

#### Why this matters

Real labeled warehouse edge-case footage is limited. Simulated unsafe scenarios improve coverage, testing, and reliability of the safety agent.

---

## Non-goals

* replacing official employer certification
* claiming legal compliance sign-off
* acting as final safety authority without human review
* broad all-industry support in MVP

---

## Technical architecture

### Frontend

* **Next.js**
* **TypeScript**
* **Tailwind CSS**
* **shadcn/ui**

### Backend / deployment

* **Butterbase** for backend scaffolding, storage, persistence, deployment

### AI / multimodal inference

* **IonRouter** for SOP parsing, frame analysis, structured JSON findings

### Messaging

* **Photon Spectrum** for iMessage interface

### AI-native development proof

* **Trae** used during development, with screenshots captured for presentation

### Verification design

* custom logic inspired by verification-centric research patterns
* every claim must tie to source evidence

---

## System architecture

```text
Next.js frontend
  -> Butterbase backend + storage
  -> SOP parser via IonRouter
  -> frame extraction + multimodal analysis via IonRouter
  -> verification layer
  -> report persistence
  -> Photon Spectrum iMessage delivery
```

---

## Data flow

```text
SOP PDF/text
  -> step extraction
  -> procedure JSON

Worker video
  -> frame sampling
  -> evidence analysis

Procedure JSON + frame evidence
  -> verification layer
  -> compliance report JSON

Compliance report JSON
  -> manager UI
  -> Photon iMessage coaching
```

---

## Data models

### Procedure

```json
{
  "procedure_id": "forklift_preop_v1",
  "title": "Forklift Pre-Operation Safety Check",
  "role": "Forklift Operator",
  "steps": [
    {
      "step_id": "s1",
      "order": 1,
      "label": "Wear high-visibility vest",
      "required": true,
      "evidence_type": "ppe",
      "severity_if_missing": "high"
    },
    {
      "step_id": "s2",
      "order": 2,
      "label": "Inspect forklift exterior",
      "required": true,
      "evidence_type": "inspection",
      "severity_if_missing": "high"
    },
    {
      "step_id": "s3",
      "order": 3,
      "label": "Check brakes before movement",
      "required": true,
      "evidence_type": "action",
      "severity_if_missing": "high"
    }
  ]
}
```

### Submission

```json
{
  "submission_id": "sub_001",
  "worker_id": "worker_123",
  "worker_name": "Carlos",
  "role": "Forklift Operator",
  "zone": "Dock 3",
  "procedure_id": "forklift_preop_v1",
  "video_url": "/uploads/forklift-check-carlos.mp4"
}
```

### Report

```json
{
  "report_id": "rep_001",
  "submission_id": "sub_001",
  "overall_score": 62,
  "risk_level": "high",
  "summary": "Worker skipped brake check and no safety vest was visible.",
  "step_results": [
    {
      "step_id": "s1",
      "label": "Wear high-visibility vest",
      "status": "failed",
      "confidence": 0.94,
      "evidence_timestamp": "00:03",
      "verification_status": "verified_against_sop_and_video_frames"
    },
    {
      "step_id": "s3",
      "label": "Check brakes before movement",
      "status": "failed",
      "confidence": 0.81,
      "evidence_timestamp": "00:09",
      "verification_status": "verified_against_sop_and_video_frames"
    }
  ],
  "recommended_action": "Send corrective coaching and require resubmission."
}
```

### Training payload

```json
{
  "training_id": "train_001",
  "report_id": "rep_001",
  "worker_id": "worker_123",
  "title": "Forklift Safety Refresher",
  "focus_areas": [
    "Wear high-visibility vest",
    "Complete brake inspection before movement"
  ],
  "message": "You missed two critical steps. Review PPE and brake check before operating the forklift.",
  "quiz": [
    {
      "question": "What should be completed before moving the forklift?",
      "options": ["Raise the forks", "Check the brakes", "Turn on music"],
      "correct_answer": "Check the brakes"
    }
  ]
}
```

---

## UI screens

### 1. Landing page

* headline
* one-line pitch
* upload CTA
* partner badges if useful

### 2. SOP + video upload page

* SOP PDF uploader
* text-paste fallback
* video uploader
* analyze button
* demo data button

### 3. Compliance report page

* worker info
* compliance score
* risk level
* per-step findings
* timestamps
* confidence
* verification status
* send to worker button

### 4. Synthetic scenario panel

* 3 to 4 scenario cards
* note on sparse real-world edge-case footage

### 5. iMessage demo

* worker asks what went wrong
* agent replies with coaching and quiz

---

## Folder structure

```text
/app
  /upload
  /report
  /scenarios
/components
  upload-form.tsx
  report-card.tsx
  verification-badge.tsx
  scenario-gallery.tsx
/lib
  parse-sop.ts
  analyze-video.ts
  verify-findings.ts
  send-photon.ts
/data
  demo-sop.json
  synthetic-scenarios.json
/public
  demo-clips/
```

---

## Implementation plan

### Phase 1: UI shell

* landing page
* upload form
* report page shell

### Phase 2: SOP ingestion

* PDF upload
* text extraction or fallback
* step extraction into JSON

### Phase 3: video analysis

* save video
* extract sampled frames
* send analysis request to IonRouter
* return structured findings

### Phase 4: verification layer

* map findings to SOP steps
* assign confidence
* assign verification status

### Phase 5: Photon integration

* send corrective coaching to worker
* show iMessage thread

### Phase 6: scenario gallery

* load synthetic unsafe scenarios
* display Track 4 synergy on screen

---

## Evaluation strategy

### 1. Track Integration & Synergy

How ClipGuard scores well:

* Track 1 core: warehouse compliance video agent
* Track 4 augmentation: synthetic unsafe scenarios used to improve/test safety coverage

### 2. Ecosystem & Tooling Mastery

How ClipGuard scores well:

* Trae screenshots prove AI-native development
* Butterbase handles backend/storage/deployment
* Photon powers iMessage UX
* IonRouter powers multimodal reasoning
* verification-first design aligns with MiroMind philosophy

### 3. Technical Execution & Innovation

How ClipGuard scores well:

* SOP + video multimodal pipeline
* evidence-backed verification
* structured findings with confidence and timestamps
* closed-loop remediation over iMessage

### 4. Real-World Potential & GTM

How ClipGuard scores well:

* specific buyer: warehouse safety / ops managers
* repeated workflow: recurring safety checks and retraining
* strong expansion path: PPE, pallet handling, dock safety, manufacturing compliance

---

## GTM and startup framing

### Initial wedge

* warehouse forklift pre-op safety and worker submissions

### Expansion path

* pallet jack checks
* loading dock safety
* PPE audits
* manual lifting ergonomics
* manufacturing floor procedures
* field operations safety compliance

### Why this is venture-shaped

* repeated enterprise pain point
* measurable ROI in training and supervisor time
* natural data flywheel from reports and resubmissions
* expandable into broader industrial operations workflows

---

## Risks and mitigations

### Risk: PDF parsing fails

Mitigation: text-paste fallback and demo SOP button

### Risk: video analysis is brittle

Mitigation: use representative demo clip and sampled-frame analysis

### Risk: claims seem hallucinated

Mitigation: verification status, timestamps, confidence, and matched SOP step

### Risk: Track 4 looks weak

Mitigation: explicitly show synthetic scenario gallery and describe how it improves sparse-data coverage

### Risk: Photon feels bolted on

Mitigation: make iMessage coaching a central demo moment

---

## Pitch script

### One-line pitch

ClipGuard is a verified warehouse safety agent that turns SOP PDFs and worker videos into evidence-backed compliance coaching over iMessage.

### Extended pitch

We bridge Track 1 and Track 4 by using synthetic warehouse safety scenarios to improve a vertical video agent for compliance workflows where real labeled edge-case footage is limited. Every safety finding is grounded in both the SOP and frame-level evidence, reducing hallucinated claims and making the system usable for real operational teams.

---

## Success criteria

The project is successful if the demo clearly shows:

* one SOP turned into structured safety steps
* one worker video analyzed against those steps
* a verified report with timestamps and confidence
* worker coaching delivered through iMessage
* synthetic scenario support visible as Track 4 synergy
* partner stack visibly integrated

---

## Final positioning

ClipGuard is not a generic “AI safety checker.”
It is a **verification-first warehouse safety agent** designed as a venture-scale wedge into industrial compliance and training workflows.
