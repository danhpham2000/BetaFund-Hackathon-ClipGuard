import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { AnalyzeSubmissionDto } from './dto/analyze-submission.dto';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { SubmissionsService } from './submissions.service';

@Controller('submissions')
export class SubmissionsController {
  constructor(private readonly submissionsService: SubmissionsService) {}

  @Post()
  async createSubmission(@Body() dto: CreateSubmissionDto) {
    return this.submissionsService.createSubmission(dto);
  }

  @Post(':id/analyze')
  async analyzeSubmission(@Param('id') id: string, @Body() dto: AnalyzeSubmissionDto) {
    return this.submissionsService.analyzeSubmission(id, dto);
  }

  @Post(':id/send-coaching')
  async sendCoaching(@Param('id') id: string) {
    return this.submissionsService.sendCoaching(id);
  }

  @Get(':id/report')
  async getSubmissionReport(@Param('id') id: string) {
    return this.submissionsService.getSubmissionReport(id);
  }
}
