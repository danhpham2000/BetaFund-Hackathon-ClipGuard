# ClipGuard Lite Backend

NestJS backend for the ClipGuard MVP. Butterbase handles database persistence and file storage; the Nest layer adds validation, workflow orchestration, and edge-case handling around SOP ingestion and compliance analysis.

## Butterbase app

- App ID: `app_zxeios81nzcw`
- API base: `https://api.butterbase.ai`
- Frontend URL: `https://clipguard-lite.butterbase.dev`

## What this backend does

- Requests Butterbase upload URLs for SOP PDFs and worker MP4 videos
- Ingests SOP text into structured procedure steps
- Stores procedures, submissions, reports, training payloads, and synthetic scenarios in Butterbase
- Generates verification-first compliance reports with timestamps, confidence, and corrective coaching
- Generates synthetic scenario videos with Seedance on BytePlus when configured, falling back to IonRouter when it is not
- Uses IonRouter when configured for SOP extraction and video analysis, with deterministic fallbacks when the provider is unavailable
- Prepares and optionally sends Photon iMessage coaching when the delivery endpoint is configured
- Handles fallback cases called out in `SPEC.md`

## API surface

- `GET /api/health`
- `POST /api/files/upload-url`
- `GET /api/files/:objectId/download-url`
- `POST /api/procedures/ingest`
- `GET /api/procedures/:id`
- `POST /api/submissions`
- `POST /api/submissions/:id/analyze`
- `POST /api/submissions/:id/send-coaching`
- `GET /api/submissions/:id/report`
- `GET /api/portal/manager/dashboard`
- `GET /api/portal/manager/submissions/:submissionId/video`
- `GET /api/portal/worker/dashboard`
- `POST /api/portal/worker/submissions`
- `GET /api/portal/worker/submissions/:submissionId/video`
- `GET /api/synthetic-scenarios`

## Local run

```bash
npm install
npm run start:dev
```

Default local backend URL: `http://127.0.0.1:4000/api`

To verify Seedance directly:

```bash
npm run verify:seedance
```

The verifier creates a real BytePlus ModelArk video task, polls until completion, downloads the MP4 into `../video-output`, and saves the raw provider payload beside it for debugging.

## Typical flow

1. Request an SOP PDF upload URL from `/api/files/upload-url`
2. Upload the PDF directly to Butterbase storage
3. Call `/api/procedures/ingest` with the uploaded `sopObjectId` and pasted `sopText`
4. Request a worker video upload URL
5. Upload the MP4 directly to Butterbase storage
6. Call `/api/submissions` with the `videoObjectId`
   Include `phone`, optional `imessageContact`, and `deliveryChannel` (`imessage`)
7. Call `/api/submissions/:id/analyze`
8. Read the report and training payload from `/api/submissions/:id/report`
9. If needed, trigger a resend with `/api/submissions/:id/send-coaching`

## Edge cases covered

- SOP PDF can be uploaded before text extraction is available; the procedure is stored in `needs_text_fallback` state instead of failing silently
- SOP text extraction falls back from bullet parsing to sentence parsing, then to deterministic forklift-safe steps for demo resilience
- Video object IDs are validated against Butterbase storage before a submission is accepted
- Videos outside the recommended 10 to 20 second range are accepted with warnings, but videos outside 5 to 60 seconds are rejected
- Re-analyzing the same submission returns the cached report instead of duplicating rows
- Photon delivery degrades cleanly when worker contact or the provider endpoint is missing, instead of failing the whole analysis flow
