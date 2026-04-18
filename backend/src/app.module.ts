import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ButterbaseModule } from './butterbase/butterbase.module';
import { DemoModule } from './demo/demo.module';
import { HealthController } from './health/health.controller';
import { FilesModule } from './files/files.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { MessagingModule } from './messaging/messaging.module';
import { PortalModule } from './portal/portal.module';
import { ProceduresModule } from './procedures/procedures.module';
import { ScenariosModule } from './scenarios/scenarios.module';
import { SubmissionsModule } from './submissions/submissions.module';

@Module({
  imports: [
    AuthModule,
    ButterbaseModule,
    IntegrationsModule,
    FilesModule,
    ProceduresModule,
    SubmissionsModule,
    ScenariosModule,
    DemoModule,
    MessagingModule,
    PortalModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
