import { Injectable } from '@nestjs/common';
import { PhotonService } from '../integrations/photon.service';
import { TestMessageDto } from './dto/test-message.dto';

type WorkerOnboardingMessageInput = {
  workerName: string;
  phone?: string | null;
  imessageContact?: string | null;
  managerName?: string | null;
};

@Injectable()
export class MessagingService {
  constructor(private readonly photonService: PhotonService) {}

  async getCapabilities() {
    return this.photonService.getCapabilities();
  }

  async sendTest(dto: TestMessageDto) {
    const result = await this.photonService.sendCoaching({
      to: dto.to,
      channel: dto.channel,
      message:
        dto.message ??
        `ClipGuard test over ${dto.channel}: if you received this, the messaging path from the backend is live.`,
      metadata: {
        messageType: 'connectivity_test',
      },
    });

    return {
      channel: dto.channel,
      to: dto.to,
      result,
    };
  }

  async sendWorkerOnboardingMessage(input: WorkerOnboardingMessageInput) {
    const recipient = this.resolveWorkerRecipient(input);
    if (!recipient) {
      return {
        channel: 'imessage' as const,
        to: null,
        result: {
          status: 'skipped' as const,
          provider: 'photon-spectrum' as const,
          details: {
            reason: 'worker_contact_missing',
          },
        },
      };
    }

    const result = await this.photonService.sendCoaching({
      to: recipient,
      channel: 'imessage',
      message: this.buildWorkerOnboardingMessage(input),
      metadata: {
        messageType: 'worker_signup_onboarding',
      },
    });

    return {
      channel: 'imessage' as const,
      to: recipient,
      result,
    };
  }

  private buildWorkerOnboardingMessage(input: WorkerOnboardingMessageInput) {
    const managerLine = input.managerName
      ? `Your manager ${input.managerName} will review it in ClipGuard.`
      : 'Your manager will review it in ClipGuard.';

    return [
      `Welcome to the company, ${input.workerName}, and welcome to ClipGuard.`,
      'Please complete your safety compliance check by submitting a new video in the worker portal.',
      managerLine,
      'Reply here if you need the checklist or help before you record your footage.',
    ].join(' ');
  }

  private resolveWorkerRecipient(input: WorkerOnboardingMessageInput) {
    return input.imessageContact?.trim() || input.phone?.trim() || null;
  }
}
