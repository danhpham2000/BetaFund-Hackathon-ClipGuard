import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentSession } from '../auth/current-session.decorator';
import { AuthGuard } from '../auth/auth.guard';
import { AuthSession } from '../auth/auth.types';
import { RequireRoles } from '../auth/roles.decorator';
import { ReviewSubmissionDto } from './dto/review-submission.dto';
import { WorkerSubmitDto } from './dto/worker-submit.dto';
import { PortalService } from './portal.service';

@Controller('portal')
@UseGuards(AuthGuard)
export class PortalController {
  constructor(private readonly portalService: PortalService) {}

  @Get('manager/dashboard')
  @RequireRoles('manager')
  getManagerDashboard(@CurrentSession() session: AuthSession) {
    return this.portalService.getManagerDashboard(session);
  }

  @Post('manager/workers/:profileId/approve')
  @RequireRoles('manager')
  approveWorker(@CurrentSession() session: AuthSession, @Param('profileId') profileId: string) {
    return this.portalService.approveWorker(session, profileId);
  }

  @Post('manager/submissions/:submissionId/review')
  @RequireRoles('manager')
  reviewSubmission(
    @CurrentSession() session: AuthSession,
    @Param('submissionId') submissionId: string,
    @Body() dto: ReviewSubmissionDto,
  ) {
    return this.portalService.reviewSubmission(session, submissionId, dto);
  }

  @Get('manager/submissions/:submissionId/video')
  @RequireRoles('manager')
  getManagerSubmissionVideoUrl(@CurrentSession() session: AuthSession, @Param('submissionId') submissionId: string) {
    return this.portalService.getManagerSubmissionVideoUrl(session, submissionId);
  }

  @Get('worker/dashboard')
  @RequireRoles('worker')
  getWorkerDashboard(@CurrentSession() session: AuthSession) {
    return this.portalService.getWorkerDashboard(session);
  }

  @Post('worker/submissions')
  @RequireRoles('worker')
  submitWorkerFootage(@CurrentSession() session: AuthSession, @Body() dto: WorkerSubmitDto) {
    return this.portalService.submitWorkerFootage(session, dto);
  }

  @Get('worker/submissions/:submissionId/video')
  @RequireRoles('worker')
  getWorkerSubmissionVideoUrl(@CurrentSession() session: AuthSession, @Param('submissionId') submissionId: string) {
    return this.portalService.getWorkerSubmissionVideoUrl(session, submissionId);
  }

  @Get('worker/submissions/:submissionId/coaching-audio')
  @RequireRoles('worker')
  getCoachingAudioUrl(@CurrentSession() session: AuthSession, @Param('submissionId') submissionId: string) {
    return this.portalService.getCoachingAudioUrl(session, submissionId);
  }
}
