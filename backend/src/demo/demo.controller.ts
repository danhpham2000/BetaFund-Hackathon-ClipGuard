import { Body, Controller, Get, Post } from '@nestjs/common';
import { RunDemoDto } from './dto/run-demo.dto';
import { DemoService } from './demo.service';

@Controller('demo')
export class DemoController {
  constructor(private readonly demoService: DemoService) {}

  @Get('assets')
  async getAssets() {
    return this.demoService.getAssets();
  }

  @Post('run')
  async runDemo(@Body() dto: RunDemoDto) {
    return this.demoService.runDemo(dto);
  }

  /** Quick iMessage smoke-test — sends a coaching message to the given number
   *  (defaults to PHONE_NUMBER from .env) without running a full demo submission. */
  @Post('test-imessage')
  async testImessage(@Body() dto: { to?: string; message?: string }) {
    return this.demoService.testImessage(dto.to, dto.message);
  }
}
