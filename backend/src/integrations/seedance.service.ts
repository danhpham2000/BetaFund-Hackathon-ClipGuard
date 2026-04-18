import { Injectable, Logger } from '@nestjs/common';
import { runtimeConfig } from '../config/env';

type SeedanceTaskStatus =
  | 'queued'
  | 'pending'
  | 'processing'
  | 'running'
  | 'succeeded'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'canceled'
  | 'expired';

type SeedanceTaskResponse = {
  id?: string;
  status?: SeedanceTaskStatus | string;
  error?: {
    code?: string;
    message?: string;
  };
  content?:
    | {
        video_url?: string;
        url?: string;
      }
    | Array<{
        url?: string;
        video_url?: string;
      }>;
  data?: Array<{
    id?: string;
    status?: SeedanceTaskStatus | string;
    content?: {
      video_url?: string;
      url?: string;
    };
    usage?: Record<string, unknown>;
  }>;
  usage?: Record<string, unknown>;
};

export type SeedanceVideoResult = {
  taskId: string;
  status: string;
  model: string;
  videoUrl: string;
  usage: Record<string, unknown> | null;
  providerResponse: SeedanceTaskResponse;
};

type GenerateVideoOptions = {
  prompt: string;
  durationSeconds?: number;
  aspectRatio?: '16:9' | '9:16' | '1:1' | '4:3' | '3:4' | '21:9';
  resolution?: '480p' | '720p' | '1080p';
  cameraFixed?: boolean;
};

@Injectable()
export class SeedanceService {
  private readonly logger = new Logger(SeedanceService.name);

  isConfigured() {
    return Boolean(runtimeConfig.seedanceApiKey);
  }

  async generateVideo(options: GenerateVideoOptions): Promise<SeedanceVideoResult> {
    if (!this.isConfigured()) {
      throw new Error('Seedance is not configured for video generation');
    }

    const prompt = this.buildPrompt(options);
    const created = await this.requestJson<SeedanceTaskResponse>(
      `${runtimeConfig.seedanceApiUrl}/contents/generations/tasks`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${runtimeConfig.seedanceApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: runtimeConfig.seedanceVideoModel,
          content: [
            {
              type: 'text',
              text: prompt,
            },
          ],
        }),
      },
    );

    const taskId = created.id ?? created.data?.[0]?.id;
    if (!taskId) {
      throw new Error(`Seedance did not return a task id: ${JSON.stringify(created)}`);
    }

    const immediateUrl = this.extractVideoUrl(created);
    if (immediateUrl) {
      return {
        taskId,
        status: String(created.status ?? created.data?.[0]?.status ?? 'succeeded'),
        model: runtimeConfig.seedanceVideoModel,
        videoUrl: immediateUrl,
        usage: created.usage ?? created.data?.[0]?.usage ?? null,
        providerResponse: created,
      };
    }

    return this.pollVideoTask(taskId);
  }

  private async pollVideoTask(
    taskId: string,
    maxAttempts = 40,
    intervalMs = 5000,
  ): Promise<SeedanceVideoResult> {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (attempt > 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));
      }

      const task = await this.requestJson<SeedanceTaskResponse>(
        `${runtimeConfig.seedanceApiUrl}/contents/generations/tasks/${taskId}`,
        {
          headers: {
            Authorization: `Bearer ${runtimeConfig.seedanceApiKey}`,
          },
        },
      );

      const status = String(task.status ?? task.data?.[0]?.status ?? 'unknown');
      const videoUrl = this.extractVideoUrl(task);
      if (videoUrl && ['succeeded', 'completed'].includes(status)) {
        return {
          taskId,
          status,
          model: runtimeConfig.seedanceVideoModel,
          videoUrl,
          usage: task.usage ?? task.data?.[0]?.usage ?? null,
          providerResponse: task,
        };
      }

      if (['failed', 'expired', 'cancelled', 'canceled'].includes(status)) {
        const errorMessage = task.error?.message ?? `Seedance task ${taskId} ended with status ${status}`;
        throw new Error(errorMessage);
      }
    }

    this.logger.warn(`Seedance video task ${taskId} timed out while polling`);
    throw new Error(`Seedance video task ${taskId} timed out`);
  }

  private buildPrompt(options: GenerateVideoOptions) {
    const prompt = options.prompt.trim();
    const durationSeconds = options.durationSeconds ?? 5;
    const aspectRatio = options.aspectRatio ?? '16:9';
    const resolution = options.resolution ?? '720p';
    const cameraFixed = options.cameraFixed ?? false;

    // Seedance quick-start examples encode generation controls directly in the text prompt.
    // Keeping those modifiers in one place makes the HTTP payload stable across model versions.
    return [
      prompt,
      `--ratio ${aspectRatio}`,
      `--resolution ${resolution}`,
      `--duration ${durationSeconds}`,
      `--camerafixed ${String(cameraFixed)}`,
    ].join(' ');
  }

  private extractVideoUrl(payload: SeedanceTaskResponse) {
    const directContent = payload.content;
    if (Array.isArray(directContent)) {
      const first = directContent[0];
      if (first?.video_url) {
        return first.video_url;
      }
      if (first?.url) {
        return first.url;
      }
    }

    if (!Array.isArray(directContent) && directContent?.video_url) {
      return directContent.video_url;
    }

    if (!Array.isArray(directContent) && directContent?.url) {
      return directContent.url;
    }

    return payload.data?.[0]?.content?.video_url ?? payload.data?.[0]?.content?.url ?? null;
  }

  private async requestJson<T>(url: string, init?: RequestInit): Promise<T> {
    const response = await fetch(url, init);
    const rawBody = await response.text();

    if (!response.ok) {
      throw new Error(`Seedance request to ${url} failed with HTTP ${response.status}: ${rawBody}`);
    }

    if (!rawBody.trim()) {
      throw new Error(`Seedance request to ${url} returned an empty response body`);
    }

    return JSON.parse(rawBody) as T;
  }
}
