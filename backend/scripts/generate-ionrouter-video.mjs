import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const apiKey = process.env.IONROUTER_API_KEY;

if (!apiKey) {
  throw new Error("IONROUTER_API_KEY is missing in backend/.env");
}

const outputDir = path.join(process.cwd(), "..", "video-output");
await mkdir(outputDir, { recursive: true });

const prompt = [
  "A realistic warehouse safety training clip.",
  "A forklift operator performs a pre-operation safety check inside a warehouse.",
  "The worker wears a high-visibility vest, inspects the forks and exterior, checks the brakes, and confirms the aisle is clear before moving.",
  "Industrial lighting, safety signage, stable camera, 6 to 8 seconds, realistic motion, no text overlay.",
].join(" ");

const created = await requestJson("https://api.ionrouter.io/v1/video/generations", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "wan2.2-t2v-general",
    prompt,
  }),
});

const jobId = created.id;
if (!jobId) {
  throw new Error(`IonRouter did not return a job id: ${JSON.stringify(created)}`);
}

let statusPayload = created;
const startedAt = Date.now();

while (Date.now() - startedAt < 5 * 60_000) {
  if (statusPayload.status === "succeeded") {
    break;
  }

  if (statusPayload.status === "failed") {
    throw new Error(`IonRouter video job failed: ${JSON.stringify(statusPayload)}`);
  }

  await sleep(3000);
  statusPayload = await requestJson(`https://api.ionrouter.io/v1/video/generations/${jobId}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });
}

if (statusPayload.status !== "succeeded" || !statusPayload.output?.video_url) {
  throw new Error(`IonRouter video job did not finish successfully: ${JSON.stringify(statusPayload)}`);
}

const videoUrl = statusPayload.output.video_url;
const videoResponse = await fetch(videoUrl);

if (!videoResponse.ok) {
  throw new Error(`Downloading generated video failed with HTTP ${videoResponse.status}`);
}

const videoBytes = Buffer.from(await videoResponse.arrayBuffer());
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const videoPath = path.join(outputDir, `ionrouter-warehouse-${timestamp}.mp4`);
const metadataPath = path.join(outputDir, `ionrouter-warehouse-${timestamp}.json`);

await writeFile(videoPath, videoBytes);
await writeFile(
  metadataPath,
  JSON.stringify(
    {
      prompt,
      jobId,
      videoUrl,
      status: statusPayload.status,
      providerResponse: statusPayload,
    },
    null,
    2,
  ),
);

console.log(
  JSON.stringify(
    {
      videoPath,
      metadataPath,
      jobId,
      videoUrl,
    },
    null,
    2,
  ),
);

async function requestJson(url, init = {}) {
  const response = await fetch(url, init);
  const rawBody = await response.text();

  if (!response.ok) {
    throw new Error(`Request to ${url} failed with HTTP ${response.status}: ${rawBody}`);
  }

  return JSON.parse(rawBody);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
