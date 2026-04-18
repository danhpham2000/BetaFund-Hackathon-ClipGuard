import { Injectable, NotFoundException } from '@nestjs/common';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { ButterbaseService } from '../butterbase/butterbase.service';
import { runtimeConfig } from '../config/env';
import { PhotonService } from '../integrations/photon.service';
import { ProceduresService } from '../procedures/procedures.service';
import { SubmissionsService } from '../submissions/submissions.service';
import { RunDemoDto } from './dto/run-demo.dto';

const DEMO_SOP_TEXT = `Forklift pre-operation safety check:
1. Wear high-visibility vest before operating the forklift.
2. Inspect the forklift exterior and forks for visible damage.
3. Check brakes before movement.
4. Confirm the aisle and path are clear before driving.`;

const DEMO_ASSETS = {
  sopPdf: {
    filename: 'Warehouse.pdf',
    contentType: 'application/pdf',
    path: path.join(process.cwd(), 'src', 'data', 'Warehouse.pdf'),
  },
  workerVideo: {
    filename: 'warehouse_demo.mp4',
    contentType: 'video/mp4',
    path: path.join(process.cwd(), 'src', 'data', 'warehouse_demo.mp4'),
    durationSeconds: 9,
  },
} as const;

@Injectable()
export class DemoService {
  constructor(
    private readonly butterbaseService: ButterbaseService,
    private readonly proceduresService: ProceduresService,
    private readonly submissionsService: SubmissionsService,
    private readonly photonService: PhotonService,
  ) {}

  async getAssets() {
    const [pdfStats, videoStats] = await Promise.all([
      this.readAssetStats(DEMO_ASSETS.sopPdf.path),
      this.readAssetStats(DEMO_ASSETS.workerVideo.path),
    ]);

    return {
      procedureTitle: 'Forklift Pre-Operation Safety Check',
      procedureRole: 'Forklift Operator',
      sopText: DEMO_SOP_TEXT,
      assets: [
        {
          kind: 'sop_pdf',
          filename: DEMO_ASSETS.sopPdf.filename,
          contentType: DEMO_ASSETS.sopPdf.contentType,
          sizeBytes: pdfStats.size,
        },
        {
          kind: 'worker_video',
          filename: DEMO_ASSETS.workerVideo.filename,
          contentType: DEMO_ASSETS.workerVideo.contentType,
          sizeBytes: videoStats.size,
          durationSeconds: DEMO_ASSETS.workerVideo.durationSeconds,
        },
      ],
    };
  }

  async testImessage(to?: string, message?: string) {
    const recipient = to ?? runtimeConfig.photonPhoneNumber ?? null;
    if (!recipient) {
      return {
        configured: false,
        status: 'skipped',
        provider: 'photon-spectrum',
        details: { reason: 'No recipient provided and PHONE_NUMBER is not set' },
      };
    }

    const text = message ?? 'ClipGuard iMessage test: safety coaching delivery verified.';
    const result = await this.photonService.sendCoaching({
      to: recipient,
      channel: 'imessage',
      message: text,
      metadata: { source: 'demo_test' },
    });

    return {
      configured: this.photonService.isConfigured(),
      recipient,
      ...result,
    };
  }

  async runDemo(dto: RunDemoDto) {
    const [sopObjectId, videoObjectId] = await Promise.all([
      this.uploadLocalAsset(
        DEMO_ASSETS.sopPdf.path,
        DEMO_ASSETS.sopPdf.filename,
        DEMO_ASSETS.sopPdf.contentType,
      ),
      this.uploadLocalAsset(
        DEMO_ASSETS.workerVideo.path,
        DEMO_ASSETS.workerVideo.filename,
        DEMO_ASSETS.workerVideo.contentType,
      ),
    ]);

    const procedure = await this.proceduresService.createProcedure({
      title: 'Forklift Pre-Operation Safety Check',
      role: 'Forklift Operator',
      sopObjectId,
      sopText: DEMO_SOP_TEXT,
      procedureCode: `forklift_preop_demo_${Date.now()}`,
    });

    const submission = await this.submissionsService.createSubmission({
      workerExternalId: dto.workerExternalId ?? `demo_worker_${Date.now()}`,
      workerName: dto.workerName ?? 'Carlos',
      role: 'Forklift Operator',
      zone: dto.zone ?? 'Dock 3',
      phone: dto.phone,
      imessageContact: dto.imessageContact,
      deliveryChannel: dto.deliveryChannel ?? 'imessage',
      procedureId: procedure.procedure.id,
      videoObjectId,
      videoFilename: DEMO_ASSETS.workerVideo.filename,
      videoDurationSeconds: DEMO_ASSETS.workerVideo.durationSeconds,
      sourceType: 'demo_asset',
    });

    const analysis = await this.submissionsService.analyzeSubmission(submission.submission.id, {});

    return {
      procedure,
      submission,
      analysis,
    };
  }

  private async uploadLocalAsset(filePath: string, filename: string, contentType: string) {
    const fileBuffer = await this.readAsset(filePath);
    const uploadTarget = await this.butterbaseService.createUploadUrl({
      filename,
      contentType,
      sizeBytes: fileBuffer.byteLength,
    });

    // The demo bootstrap intentionally performs a server-side PUT so the frontend can trigger a
    // full golden-path run with one button. This keeps the visible UI flow simple while still
    // storing the exact same Butterbase object ids used by the regular upload path.
    const uploadResponse = await fetch(uploadTarget.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
      },
      body: new Uint8Array(fileBuffer),
    });

    if (!uploadResponse.ok) {
      throw new Error(`Uploading ${filename} to Butterbase storage failed with HTTP ${uploadResponse.status}`);
    }

    return uploadTarget.objectId;
  }

  private async readAsset(filePath: string) {
    try {
      return await readFile(filePath);
    } catch (error) {
      throw new NotFoundException(`Demo asset not found at ${filePath}`, {
        cause: error,
      });
    }
  }

  private async readAssetStats(filePath: string) {
    try {
      return await stat(filePath);
    } catch (error) {
      throw new NotFoundException(`Demo asset not found at ${filePath}`, {
        cause: error,
      });
    }
  }
}
