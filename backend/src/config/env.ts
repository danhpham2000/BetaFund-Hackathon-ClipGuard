import 'dotenv/config';

export type RuntimeConfig = {
  port: number;
  host: string;
  corsOrigins: string[];
  butterbaseApiUrl: string;
  butterbaseAppId: string;
  butterbaseServiceKey: string;
  photonApiKey: string | null;
  photonProjectId: string | null;
  photonPhoneNumber: string | null;
  photonApiUrl: string | null;
  seedanceApiKey: string | null;
  seedanceApiUrl: string;
  seedanceVideoModel: string;
  ionrouterApiKey: string | null;
  ionrouterApiUrl: string;
  ionrouterVisionModel: string;
  ionrouterTextModel: string;
  ionrouterVideoModel: string;
  ionrouterTtsModel: string;
};

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function readOptionalEnv(...names: string[]): string | null {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) {
      return value;
    }
  }

  return null;
}

function readListEnv(name: string): string[] {
  const value = process.env[name]?.trim();
  if (!value) {
    return [];
  }

  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function loadConfig(): RuntimeConfig {
  const portValue = process.env.PORT?.trim() ?? '3000';
  const port = Number(portValue);

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`PORT must be a positive integer. Received: ${portValue}`);
  }

  return {
    port,
    host: process.env.HOST?.trim() || '127.0.0.1',
    corsOrigins: readListEnv('CORS_ORIGINS'),
    butterbaseApiUrl: readRequiredEnv('BUTTERBASE_API_URL').replace(/\/+$/, ''),
    butterbaseAppId: readRequiredEnv('BUTTERBASE_APP_ID'),
    butterbaseServiceKey: readRequiredEnv('BUTTERBASE_SERVICE_KEY'),
    photonApiKey: readOptionalEnv('PHOTON_API_KEY'),
    photonProjectId: readOptionalEnv('PHOTON_PROJECT_ID', 'PHOTO_PROJECT_ID'),
    photonPhoneNumber: readOptionalEnv('PHONE_NUMBER'),
    photonApiUrl: readOptionalEnv('PHOTON_API_URL')?.replace(/\/+$/, '') ?? null,
    seedanceApiKey: readOptionalEnv('SEEDANCE_API_KEY', 'ARK_API_KEY'),
    seedanceApiUrl: (
      readOptionalEnv('SEEDANCE_API_URL', 'ARK_BASE_URL') ??
      'https://ark.ap-southeast.bytepluses.com/api/v3'
    ).replace(/\/+$/, ''),
    seedanceVideoModel:
      readOptionalEnv('SEEDANCE_VIDEO_MODEL') ??
      'seedance-1-0-pro-fast-251015',
    ionrouterApiKey: readOptionalEnv('IONROUTER_API_KEY'),
    ionrouterApiUrl: (readOptionalEnv('IONROUTER_API_URL', 'IONROUTER_BASE_URL') ?? 'https://api.ionrouter.io/v1').replace(/\/+$/, ''),
    ionrouterVisionModel: readOptionalEnv('IONROUTER_VISION_MODEL') ?? 'qwen2.5-vl-72b-instruct',
    ionrouterTextModel: readOptionalEnv('IONROUTER_TEXT_MODEL') ?? 'qwen3.5-122b-a10b',
    ionrouterVideoModel: readOptionalEnv('IONROUTER_VIDEO_MODEL') ?? 'wan2.1-14b',
    ionrouterTtsModel: readOptionalEnv('IONROUTER_TTS_MODEL') ?? 'kokoro',
  };
}

export const runtimeConfig = loadConfig();
