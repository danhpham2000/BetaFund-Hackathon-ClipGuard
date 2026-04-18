import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const apiKey = process.env.SEEDANCE_API_KEY ?? process.env.ARK_API_KEY;
const baseUrl = (
  process.env.SEEDANCE_API_URL ??
  process.env.ARK_BASE_URL ??
  'https://ark.ap-southeast.bytepluses.com/api/v3'
).replace(/\/+$/, '');
const model = process.env.SEEDANCE_VIDEO_MODEL ?? 'seedance-1-0-pro-fast-251015';

if (!apiKey) {
  throw new Error('SEEDANCE_API_KEY (or ARK_API_KEY) is missing in backend/.env');
}

const outputDir = path.join(process.cwd(), '..', 'video-output');
await mkdir(outputDir, { recursive: true });

const prompt = [
  'A realistic warehouse safety training clip.',
  'A forklift operator performs a pre-operation safety check inside a warehouse.',
  'The worker wears a high-visibility vest, inspects the forks and exterior, checks the brakes, and confirms the aisle is clear before moving.',
  'Industrial lighting, safety signage, stable motion, realistic environment, no text overlay.',
].join(' ');
const promptWithControls = [
  prompt,
  '--ratio 16:9',
  '--resolution 720p',
  '--duration 5',
  '--camerafixed false',
].join(' ');

const created = await requestJson(`${baseUrl}/contents/generations/tasks`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    model,
    content: [
      {
        type: 'text',
        text: promptWithControls,
      },
    ],
  }),
});

const taskId = created.id ?? created.data?.[0]?.id;
if (!taskId) {
  throw new Error(`Seedance did not return a task id: ${JSON.stringify(created)}`);
}

let task = created;
const startedAt = Date.now();
while (Date.now() - startedAt < 6 * 60_000) {
  const status = String(task.status ?? task.data?.[0]?.status ?? 'unknown');
  const videoUrl = extractVideoUrl(task);
  if (videoUrl && ['succeeded', 'completed'].includes(status)) {
    const videoResponse = await fetch(videoUrl);
    if (!videoResponse.ok) {
      throw new Error(`Downloading generated video failed with HTTP ${videoResponse.status}`);
    }

    const videoBytes = Buffer.from(await videoResponse.arrayBuffer());
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const videoPath = path.join(outputDir, `seedance-warehouse-${timestamp}.mp4`);
    const metadataPath = path.join(outputDir, `seedance-warehouse-${timestamp}.json`);

    await writeFile(videoPath, videoBytes);
    await writeFile(
      metadataPath,
      JSON.stringify(
        {
          taskId,
          model,
          baseUrl,
          status,
          prompt: promptWithControls,
          videoUrl,
          providerResponse: task,
        },
        null,
        2,
      ),
    );

    console.log(
      JSON.stringify(
        {
          taskId,
          status,
          model,
          videoUrl,
          videoPath,
          metadataPath,
        },
        null,
        2,
      ),
    );
    process.exit(0);
  }

  if (['failed', 'expired', 'cancelled', 'canceled'].includes(status)) {
    throw new Error(`Seedance task ${taskId} ended with status ${status}: ${JSON.stringify(task)}`);
  }

  await sleep(5000);
  task = await requestJson(`${baseUrl}/contents/generations/tasks/${taskId}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });
}

throw new Error(`Seedance task ${taskId} timed out after 6 minutes`);

async function requestJson(url, init = {}) {
  const response = await fetch(url, init);
  const rawBody = await response.text();

  if (!response.ok) {
    throw new Error(`Request to ${url} failed with HTTP ${response.status}: ${rawBody}`);
  }

  return JSON.parse(rawBody);
}

function extractVideoUrl(payload) {
  if (Array.isArray(payload.content)) {
    return payload.content[0]?.video_url ?? payload.content[0]?.url ?? null;
  }

  if (payload.content?.video_url) {
    return payload.content.video_url;
  }

  if (payload.content?.url) {
    return payload.content.url;
  }

  return payload.data?.[0]?.content?.video_url ?? payload.data?.[0]?.content?.url ?? null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
