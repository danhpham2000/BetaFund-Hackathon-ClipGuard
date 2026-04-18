import { Module } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ButterbaseModule } from '../butterbase/butterbase.module';
import { MessagingModule } from '../messaging/messaging.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';

@Module({
  imports: [ButterbaseModule, MessagingModule],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, Reflector],
  exports: [AuthService, AuthGuard],
})
export class AuthModule {}
