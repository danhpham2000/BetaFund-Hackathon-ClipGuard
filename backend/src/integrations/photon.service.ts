import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Spectrum, cloud, text } from 'spectrum-ts';
import { runtimeConfig } from '../config/env';
import { IonRouterService } from './ionrouter.service';

// The backend is compiled as CommonJS, so we load the provider through the public package export
// at runtime instead of importing an internal dist path that Node rejects.
const { imessage } = require('spectrum-ts/providers/imessage') as {
  imessage: {
    config: () => unknown;
    (input: Awaited<ReturnType<typeof Spectrum>>): {
      user: (userID: string) => Promise<unknown>;
      space: (users: unknown[]) => Promise<unknown>;
    };
  };
};

type PhotonDeliveryInput = {
  to: string;
  channel: string;
  message: string;
  metadata?: Record<string, unknown>;
};

type PhotonDeliveryResult = {
  status: 'sent' | 'skipped' | 'failed';
  provider: 'photon-spectrum';
  details: Record<string, unknown>;
};

// Minimal shapes for Spectrum message iteration — avoids importing internal types
type SpectrumSpace = { send: (...content: unknown[]) => Promise<void> };
type SpectrumMessage = {
  content: { type: string; text?: string };
  sender: { id: string };
};

@Injectable()
export class PhotonService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PhotonService.name);
  private appPromise: Promise<Awaited<ReturnType<typeof Spectrum>>> | null = null;

  constructor(private readonly ionRouterService: IonRouterService) {}

  async onModuleInit() {
    if (this.isConfigured()) {
      // Start the incoming message listener in the background — never blocks the module bootstrap
      void this.startMessageListener();
    }
  }

  isConfigured() {
    return Boolean(runtimeConfig.photonApiKey && runtimeConfig.photonProjectId);
  }

  async getCapabilities() {
    if (!this.isConfigured()) {
      return {
        photonConfigured: false,
        supportedChannels: ['imessage'],
        defaultFrom: runtimeConfig.photonPhoneNumber ?? null,
        transport: {
          provider: 'photon-spectrum',
          reason: 'photon_credentials_missing',
        },
      };
    }

    try {
      const [platforms, imessageInfo] = await Promise.all([
        cloud.getPlatforms(runtimeConfig.photonProjectId!),
        cloud.getImessageInfo(runtimeConfig.photonProjectId!),
      ]);

      return {
        photonConfigured: true,
        supportedChannels: ['imessage'],
        defaultFrom: runtimeConfig.photonPhoneNumber ?? null,
        transport: {
          provider: 'photon-spectrum',
          imessageEnabled: platforms.imessage.enabled,
          imessageType: imessageInfo.type,
        },
      };
    } catch (error) {
      return {
        photonConfigured: true,
        supportedChannels: ['imessage'],
        defaultFrom: runtimeConfig.photonPhoneNumber ?? null,
        transport: {
          provider: 'photon-spectrum',
          error: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }

  async sendCoaching(input: PhotonDeliveryInput): Promise<PhotonDeliveryResult> {
    if (!this.isConfigured()) {
      return {
        status: 'skipped',
        provider: 'photon-spectrum',
        details: {
          reason: 'photon_credentials_missing',
        },
      };
    }

    if (input.channel !== 'imessage') {
      return {
        status: 'skipped',
        provider: 'photon-spectrum',
        details: {
          reason: 'channel_not_supported',
          supportedChannels: ['imessage'],
        },
      };
    }

    try {
      const app = await this.getApp();
      const platform = imessage(app);
      const user = await platform.user(input.to);
      const space = await platform.space([user]);

      // Spectrum normalizes the platform-specific transport work into a single send call. That
      // keeps our coaching workflow stable even if Photon changes the underlying iMessage wiring.
      await app.send(space as any, text(input.message));

      return {
        status: 'sent',
        provider: 'photon-spectrum',
        details: {
          channel: input.channel,
          recipient: input.to,
          metadata: input.metadata ?? {},
        },
      };
    } catch (error) {
      this.logger.error('Photon Spectrum delivery failed', error instanceof Error ? error.stack : undefined);

      return {
        status: 'failed',
        provider: 'photon-spectrum',
        details: {
          error: error instanceof Error ? error.message : String(error),
          recipient: input.to,
        },
      };
    }
  }

  private async startMessageListener() {
    try {
      const app = await this.getApp();
      this.logger.log('ClipGuard iMessage agent is listening for incoming messages');

      const messages = app.messages as AsyncIterable<[SpectrumSpace, SpectrumMessage]>;
      for await (const [space, message] of messages) {
        void this.handleIncomingMessage(space, message).catch((err: unknown) => {
          this.logger.error(
            'Error responding to incoming iMessage',
            err instanceof Error ? err.stack : String(err),
          );
        });
      }
    } catch (error) {
      this.logger.error(
        'iMessage listener crashed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async handleIncomingMessage(space: SpectrumSpace, message: SpectrumMessage) {
    const content = message.content;
    if (content?.type !== 'text' || !content.text?.trim()) {
      return;
    }

    const userText = content.text.trim();
    this.logger.log(`iMessage from ${message.sender?.id ?? 'unknown'}: ${userText.slice(0, 80)}`);

    const reply = await this.ionRouterService.chatWithAgent(userText);
    if (!reply) {
      this.logger.warn('Agent produced no reply — skipping response');
      return;
    }

    await space.send(text(reply));
    this.logger.log(`Replied to ${message.sender?.id ?? 'unknown'}`);
  }

  async onModuleDestroy() {
    if (!this.appPromise) {
      return;
    }

    const app = await this.appPromise.catch(() => null);
    this.appPromise = null;

    if (app) {
      await app.stop();
    }
  }

  private getApp() {
    if (!this.appPromise) {
      this.appPromise = Spectrum({
        projectId: runtimeConfig.photonProjectId!,
        projectSecret: runtimeConfig.photonApiKey!,
        providers: [imessage.config() as any],
      });
    }

    return this.appPromise;
  }
}
