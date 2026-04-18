import { Body, Controller, Get, Headers, Post, UseGuards } from '@nestjs/common';
import { CurrentSession } from './current-session.decorator';
import { AuthGuard } from './auth.guard';
import { AuthSession } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { SignupDto } from './dto/signup.dto';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  async signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  /**
   * Recovery for Butterbase auth users without a `user_profiles` row (orphaned after failed signup).
   * Use the same access token from login; no password in body.
   */
  @Post('complete-profile')
  async completeProfile(
    @Headers('authorization') authorizationHeader: string | undefined,
    @Body() dto: CompleteProfileDto,
  ) {
    return this.authService.completeProfile(authorizationHeader ?? '', dto);
  }

  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  async refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto);
  }

  @UseGuards(AuthGuard)
  @Get('me')
  getMe(@CurrentSession() session: AuthSession) {
    return session;
  }

  @Post('logout')
  async logout(@Headers('authorization') authorizationHeader?: string) {
    return this.authService.logout(authorizationHeader ?? '');
  }
}
