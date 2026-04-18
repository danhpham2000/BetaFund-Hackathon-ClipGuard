import { Module } from '@nestjs/common';
import { ProceduresModule } from '../procedures/procedures.module';
import { SubmissionsModule } from '../submissions/submissions.module';
import { DemoController } from './demo.controller';
import { DemoService } from './demo.service';

@Module({
  imports: [ProceduresModule, SubmissionsModule],
  controllers: [DemoController],
  providers: [DemoService],
})
export class DemoModule {}
