import { Global, Module } from '@nestjs/common';
import { ButterbaseService } from './butterbase.service';

@Global()
@Module({
  providers: [ButterbaseService],
  exports: [ButterbaseService],
})
export class ButterbaseModule {}
