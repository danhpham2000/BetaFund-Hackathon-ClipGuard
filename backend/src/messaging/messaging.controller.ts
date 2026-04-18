import { Body, Controller, Get, Post } from '@nestjs/common';
import { TestMessageDto } from './dto/test-message.dto';
import { MessagingService } from './messaging.service';

@Controller('messaging')
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  @Get('capabilities')
  getCapabilities() {
    return this.messagingService.getCapabilities();
  }

  @Post('test')
  async sendTest(@Body() dto: TestMessageDto) {
    return this.messagingService.sendTest(dto);
  }
}
