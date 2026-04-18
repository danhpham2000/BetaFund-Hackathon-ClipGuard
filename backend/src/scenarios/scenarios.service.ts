import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ButterbaseService } from '../butterbase/butterbase.service';
import { IonRouterService } from '../integrations/ionrouter.service';
import { SeedanceService } from '../integrations/seedance.service';
import { SyntheticScenarioRecord } from '../types/clipguard';

const DEFAULT_SCENARIOS = [
  {
    scenario_code: 'blocked_aisle',
    title: 'Blocked aisle',
    description: 'A pallet blocks a pedestrian aisle while a forklift is approaching the turn.',
    risk_level: 'high',
    tags: ['warehouse', 'aisle', 'collision'],
    prompt_seed:
      'Warehouse safety violation: a wooden pallet completely blocks a pedestrian walkway while a yellow forklift rounds the corner at speed, driver with no visibility of the obstruction, realistic warehouse lighting, safety markings on floor',
    is_active: true,
    video_url: null,
    video_generation_status: 'none',
    video_generated_at: null,
    metadata: { syntheticPurpose: 'edge-case coverage' },
  },
  {
    scenario_code: 'missing_safety_vest',
    title: 'Missing safety vest',
    description: 'Operator begins pre-operation steps without a visible high-visibility vest.',
    risk_level: 'high',
    tags: ['ppe', 'vest'],
    prompt_seed:
      'Warehouse safety violation: forklift operator performing pre-operation checklist wearing dark clothing, no high-visibility vest visible, active loading dock background, realistic industrial environment',
    is_active: true,
    video_url: null,
    video_generation_status: 'none',
    video_generated_at: null,
    metadata: { syntheticPurpose: 'ppe detection' },
  },
  {
    scenario_code: 'unstable_pallet_stack',
    title: 'Unstable pallet stack',
    description: 'Top-heavy pallet stack leans into a shared forklift lane.',
    risk_level: 'high',
    tags: ['pallet', 'load', 'stability'],
    prompt_seed:
      'Warehouse safety hazard: tall pallet stack visibly leaning at a dangerous angle into the main forklift traffic lane, warehouse shelving background, poor stacking technique visible, fluorescent lighting',
    is_active: true,
    video_url: null,
    video_generation_status: 'none',
    video_generated_at: null,
    metadata: { syntheticPurpose: 'environment hazard coverage' },
  },
  {
    scenario_code: 'skipped_brake_check',
    title: 'Skipped brake check',
    description: 'Operator starts moving before any brake verification is visible.',
    risk_level: 'high',
    tags: ['forklift', 'brakes', 'inspection'],
    prompt_seed:
      'Warehouse safety violation: forklift operator immediately starts driving without performing any brake test or pre-operation inspection, skipping checklist steps, loading bay environment, overhead camera angle',
    is_active: true,
    video_url: null,
    video_generation_status: 'none',
    video_generated_at: null,
    metadata: { syntheticPurpose: 'critical action coverage' },
  },
];

@Injectable()
export class ScenariosService {
  private readonly logger = new Logger(ScenariosService.name);

  constructor(
    private readonly butterbaseService: ButterbaseService,
    private readonly ionRouterService: IonRouterService,
    private readonly seedanceService: SeedanceService,
  ) {}

  async listScenarios() {
    await this.ensureDefaultScenarios();

    return this.butterbaseService.listRows<SyntheticScenarioRecord>('synthetic_scenarios', {
      filters: {
        is_active: 'eq.true',
      },
      order: 'created_at.asc',
    });
  }

  async generateScenarioVideo(scenarioId: string) {
    const scenario = await this.butterbaseService.getRowById<SyntheticScenarioRecord>(
      'synthetic_scenarios',
      scenarioId,
    );

    if (!scenario.prompt_seed) {
      throw new NotFoundException(`Scenario ${scenarioId} has no prompt_seed configured for video generation`);
    }

    // Mark as processing immediately so the frontend can show a spinner
    await this.butterbaseService.updateRow<SyntheticScenarioRecord>('synthetic_scenarios', scenarioId, {
      video_generation_status: 'processing',
    });

    // Run generation in background — do not await so the HTTP response returns immediately
    void this.runVideoGeneration(scenarioId, scenario.prompt_seed, scenario.metadata ?? {});

    return {
      scenarioId,
      status: 'processing',
      message: 'Video generation started. Poll GET /synthetic-scenarios for updated status.',
    };
  }

  async generateAllVideos() {
    const scenarios = await this.listScenarios();
    const pending = scenarios.filter((s) => s.video_generation_status === 'none' || s.video_generation_status === 'failed');

    for (const scenario of pending) {
      if (!scenario.prompt_seed) continue;

      await this.butterbaseService.updateRow<SyntheticScenarioRecord>('synthetic_scenarios', scenario.id, {
        video_generation_status: 'processing',
      });

      void this.runVideoGeneration(scenario.id, scenario.prompt_seed, scenario.metadata ?? {});
    }

    return {
      queued: pending.length,
      message: `Started video generation for ${pending.length} scenario(s).`,
    };
  }

  private async runVideoGeneration(
    scenarioId: string,
    promptSeed: string,
    existingMetadata: Record<string, unknown>,
  ) {
    try {
      const provider = this.seedanceService.isConfigured() ? 'seedance' : 'ionrouter';
      const videoUrl =
        provider === 'seedance'
          ? (
              await this.seedanceService.generateVideo({
                prompt: promptSeed,
                durationSeconds: 5,
                aspectRatio: '16:9',
                resolution: '720p',
              })
            ).videoUrl
          : await this.ionRouterService.generateVideo(promptSeed);

      await this.butterbaseService.updateRow<SyntheticScenarioRecord>('synthetic_scenarios', scenarioId, {
        video_url: videoUrl,
        video_generation_status: 'ready',
        video_generated_at: new Date().toISOString(),
        metadata: {
          ...existingMetadata,
          lastVideoProvider: provider,
          lastVideoError: null,
          lastVideoAttemptAt: new Date().toISOString(),
        },
      });
      this.logger.log(`Video generation complete for scenario ${scenarioId}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Video generation error for scenario ${scenarioId}: ${message}`);
      await this.butterbaseService.updateRow<SyntheticScenarioRecord>('synthetic_scenarios', scenarioId, {
        video_generation_status: 'failed',
        metadata: {
          ...existingMetadata,
          lastVideoError: message,
          lastVideoAttemptAt: new Date().toISOString(),
        },
      });
    }
  }

  private async ensureDefaultScenarios() {
    const existing = await this.butterbaseService.listRows<SyntheticScenarioRecord>('synthetic_scenarios', {
      limit: 10,
    });

    if (existing.length) {
      return;
    }

    for (const scenario of DEFAULT_SCENARIOS) {
      await this.butterbaseService.insertRow<SyntheticScenarioRecord>('synthetic_scenarios', scenario);
    }
  }
}
