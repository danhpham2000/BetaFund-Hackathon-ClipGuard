import { Controller, Get, Param, Post } from '@nestjs/common';
import { ScenariosService } from './scenarios.service';

@Controller('synthetic-scenarios')
export class ScenariosController {
  constructor(private readonly scenariosService: ScenariosService) {}

  @Get()
  async listScenarios() {
    return this.scenariosService.listScenarios();
  }

  @Post('generate-all')
  async generateAllVideos() {
    return this.scenariosService.generateAllVideos();
  }

  @Post(':id/generate-video')
  async generateScenarioVideo(@Param('id') id: string) {
    return this.scenariosService.generateScenarioVideo(id);
  }
}
