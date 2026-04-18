# Slide 1 - Intro

## ClipGuard Lite

AI-powered warehouse safety verification and worker coaching.

- Workers upload a short warehouse safety clip.
- ClipGuard checks the clip against the SOP.
- Managers get a reviewable compliance workflow.
- Workers receive corrective coaching over iMessage.

**One-line pitch:** ClipGuard turns SOPs and worker footage into verified safety coaching.

---

# Slide 2 - Problem and Solution

## Problem

- Warehouse safety checks are still manual and inconsistent.
- Managers cannot review every worker clip in real time.
- Missed steps like PPE, brake checks, or aisle clearance create real operational risk.
- Workers often do not get fast, actionable feedback in the tools they already use.

## Solution

- Upload the SOP once and extract required safety steps.
- Let workers submit a short compliance clip from the worker portal.
- Compare observed actions against the required SOP steps.
- Route the result to managers for review and send worker coaching through iMessage.

---

# Slide 3 - Execution and Demo

## Execution

- Manager signs in and creates the warehouse procedure from SOP text or PDF.
- Worker signs in and uploads a short MP4 safety submission.
- Backend validates the upload, creates a submission, and runs compliance analysis.
- ClipGuard generates a report, recommended action, and coaching payload.

## Demo Flow

1. Show manager onboarding a procedure.
2. Show worker uploading a clip in the worker portal.
3. Show the generated compliance result and manager review state.
4. Show iMessage coaching delivered to the worker.

**Outcome:** one end-to-end loop from SOP to worker coaching.

---

# Slide 4 - Architecture

## System Architecture

- **Frontend:** Next.js manager and worker portals.
- **Backend:** NestJS API for auth, uploads, submissions, and review workflows.
- **Database and storage:** Butterbase for app data and file storage.
- **Messaging:** Photon Spectrum for iMessage delivery.
- **AI analysis:** IonRouter for SOP extraction, coaching generation, and multimodal reasoning.

## Core Flow

1. SOP and worker clip are uploaded and stored.
2. Procedure steps are extracted and persisted.
3. Submission is analyzed against those required steps.
4. Report and training payload are generated.
5. Manager reviews the result and worker receives coaching.
