import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ButterbaseService } from '../butterbase/butterbase.service';
import { createEntityCode } from '../common/code';
import { runtimeConfig } from '../config/env';
import { MessagingService } from '../messaging/messaging.service';
import { UserProfileRecord, WorkerRecord } from '../types/clipguard';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { SignupDto } from './dto/signup.dto';
import { AuthenticatedUser, AuthSession } from './auth.types';

type AuthTokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: 'Bearer';
  user: AuthenticatedUser;
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly authBaseUrl = `${runtimeConfig.butterbaseApiUrl}/auth/${runtimeConfig.butterbaseAppId}`;

  constructor(
    private readonly butterbaseService: ButterbaseService,
    private readonly messagingService: MessagingService,
  ) {}

  async signup(dto: SignupDto) {
    const existingProfiles = await this.butterbaseService.listRows<UserProfileRecord>('user_profiles', {
      filters: {
        email: `eq.${dto.email}`,
      },
      limit: 1,
    });

    if (existingProfiles.length) {
      throw new ConflictException(`An account already exists for ${dto.email}.`);
    }

    let managerProfile: UserProfileRecord | null = null;
    if (dto.role === 'worker') {
      if (!dto.managerEmail) {
        throw new BadRequestException('Worker sign-up requires a manager email.');
      }

      managerProfile = await this.findManagerByEmail(dto.managerEmail);
    }

    const signupResponse = await this.authRequest<AuthenticatedUser>('/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: dto.email,
        password: dto.password,
        display_name: dto.displayName,
      }),
    });
    if (!signupResponse?.id || !signupResponse?.email) {
      throw new ServiceUnavailableException(
        'Auth provider signup returned an unexpected response shape. Please try again.',
      );
    }

    const worker = dto.role === 'worker' ? await this.createWorkerForProfile(dto, signupResponse.id) : null;
    const profile = await this.butterbaseService.insertRow<UserProfileRecord>('user_profiles', {
      auth_user_id: signupResponse.id,
      email: signupResponse.email,
      display_name: signupResponse.display_name ?? dto.displayName,
      role: dto.role,
      manager_profile_id: managerProfile?.id ?? null,
      worker_id: worker?.id ?? null,
      approval_status: dto.role === 'manager' ? 'approved' : 'pending',
      updated_at: new Date().toISOString(),
    });
    const onboardingDelivery =
      dto.role === 'worker'
        ? await this.sendWorkerSignupOnboarding({
            worker,
            managerProfile,
          })
        : null;

    return {
      user: signupResponse,
      profile,
      onboardingDelivery,
      nextStep: this.buildNextStep(dto.role, onboardingDelivery),
    };
  }

  async login(dto: LoginDto) {
    const tokens = await this.authRequest<AuthTokens>('/login', {
      method: 'POST',
      body: JSON.stringify({
        email: dto.email,
        password: dto.password,
      }),
    });

    return this.attachProfile(tokens);
  }

  async refresh(dto: RefreshDto) {
    const tokens = await this.authRequest<AuthTokens>('/refresh', {
      method: 'POST',
      body: JSON.stringify({
        refresh_token: dto.refreshToken,
      }),
    });

    return this.attachProfile(tokens);
  }

  async logout(authorizationHeader: string) {
    this.extractAccessToken(authorizationHeader);
    await this.authRequest('/logout', {
      method: 'POST',
      headers: {
        Authorization: authorizationHeader,
      },
    });

    return { success: true };
  }

  /**
   * Links a Butterbase auth user (Bearer token) to a ClipGuard `user_profiles` row when
   * signup previously failed after auth was created, or the account was created outside ClipGuard.
   */
  async completeProfile(authorizationHeader: string, dto: CompleteProfileDto) {
    const accessToken = this.extractAccessToken(authorizationHeader);
    const user = await this.authRequest<AuthenticatedUser>('/me', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const existingForUser = await this.findProfileByAuthUserId(user.id);
    if (existingForUser) {
      throw new ConflictException('ClipGuard profile already exists for this account.');
    }

    const emailTaken = await this.butterbaseService.listRows<UserProfileRecord>('user_profiles', {
      filters: {
        email: `eq.${user.email}`,
      },
      limit: 1,
    });
    if (emailTaken.length) {
      throw new ConflictException(
        'This email is already linked to another ClipGuard profile. Sign in with that account or use a different email.',
      );
    }

    const displayName = dto.displayName ?? user.display_name ?? user.email.split('@')[0];
    const signupLike = {
      email: user.email,
      password: 'NotUsed1!',
      displayName,
      role: dto.role,
      managerEmail: dto.managerEmail,
      externalWorkerId: dto.externalWorkerId,
      workerRole: dto.workerRole,
      zone: dto.zone,
      phone: dto.phone,
      imessageContact: dto.imessageContact,
    } as SignupDto;

    let managerProfile: UserProfileRecord | null = null;
    if (dto.role === 'worker') {
      if (!dto.managerEmail) {
        throw new BadRequestException('Worker profile completion requires a manager email.');
      }
      managerProfile = await this.findManagerByEmail(dto.managerEmail);
    }

    const worker =
      dto.role === 'worker' ? await this.createWorkerForProfile(signupLike, user.id) : null;

    const profile = await this.butterbaseService.insertRow<UserProfileRecord>('user_profiles', {
      auth_user_id: user.id,
      email: user.email,
      display_name: signupLike.displayName,
      role: dto.role,
      manager_profile_id: managerProfile?.id ?? null,
      worker_id: worker?.id ?? null,
      approval_status: dto.role === 'manager' ? 'approved' : 'pending',
      updated_at: new Date().toISOString(),
    });
    const onboardingDelivery =
      dto.role === 'worker'
        ? await this.sendWorkerSignupOnboarding({
            worker,
            managerProfile,
          })
        : null;

    return {
      user,
      profile,
      onboardingDelivery,
      nextStep: dto.role === 'manager' ? 'You can use the manager portal now.' : this.buildNextStep(dto.role, onboardingDelivery),
    };
  }

  async resolveSession(authorizationHeader: string): Promise<AuthSession> {
    const accessToken = this.extractAccessToken(authorizationHeader);
    const user = await this.authRequest<AuthenticatedUser>('/me', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const profile = await this.getProfileByAuthUserId(user.id);

    return {
      accessToken,
      user,
      profile,
    };
  }

  private async attachProfile(tokens: AuthTokens) {
    const profile = await this.findProfileByAuthUserId(tokens.user.id);

    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresIn: tokens.expires_in,
      tokenType: tokens.token_type,
      user: tokens.user,
      profile,
      profileMissing: !profile,
    };
  }

  private async findManagerByEmail(email: string) {
    const profiles = await this.butterbaseService.listRows<UserProfileRecord>('user_profiles', {
      filters: {
        email: `eq.${email}`,
      },
      limit: 1,
    });

    const manager = profiles[0];
    if (!manager || manager.role !== 'manager') {
      throw new BadRequestException(`No manager account exists for ${email}.`);
    }

    if (manager.approval_status !== 'approved') {
      throw new BadRequestException(`Manager ${email} is not active yet.`);
    }

    return manager;
  }

  private async createWorkerForProfile(dto: SignupDto, authUserId: string) {
    const workerSeed = dto.externalWorkerId ?? authUserId ?? dto.email;
    return this.butterbaseService.insertRow<WorkerRecord>('workers', {
      external_worker_id: dto.externalWorkerId ?? createEntityCode('worker', workerSeed),
      name: dto.displayName,
      role: dto.workerRole ?? 'Warehouse Associate',
      zone: dto.zone ?? 'Unassigned',
      phone: dto.phone ?? null,
      imessage_contact: dto.imessageContact ?? null,
      updated_at: new Date().toISOString(),
    });
  }

  private async sendWorkerSignupOnboarding(input: {
    worker: WorkerRecord | null;
    managerProfile: UserProfileRecord | null;
  }) {
    if (!input.worker) {
      return null;
    }

    try {
      return await this.messagingService.sendWorkerOnboardingMessage({
        workerName: input.worker.name,
        phone: input.worker.phone,
        imessageContact: input.worker.imessage_contact,
        managerName: input.managerProfile?.display_name ?? input.managerProfile?.email ?? null,
      });
    } catch (error) {
      this.logger.warn(
        `Worker onboarding iMessage failed for worker ${input.worker.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        channel: 'imessage' as const,
        to: input.worker.imessage_contact ?? input.worker.phone ?? null,
        result: {
          status: 'failed' as const,
          provider: 'photon-spectrum' as const,
          details: {
            error: error instanceof Error ? error.message : String(error),
          },
        },
      };
    }
  }

  private buildNextStep(
    role: 'manager' | 'worker',
    onboardingDelivery: {
      result?: {
        status?: 'sent' | 'skipped' | 'failed';
      };
    } | null,
  ) {
    if (role === 'manager') {
      return 'Log in as a manager to start onboarding workers and procedures.';
    }

    if (onboardingDelivery?.result?.status === 'sent') {
      return 'A welcome iMessage was sent with instructions to submit the worker safety compliance video in the portal.';
    }

    if (onboardingDelivery?.result?.status === 'skipped') {
      return 'Worker profile created. Add a phone number or iMessage contact to send the automatic welcome and footage-submission reminder.';
    }

    if (onboardingDelivery?.result?.status === 'failed') {
      return 'Worker profile created, but the automatic onboarding iMessage failed. The worker can still submit the safety compliance video in the portal.';
    }

    return 'Submit your pre-safety compliance check in the worker portal. Your manager will review it there.';
  }

  private async findProfileByAuthUserId(authUserId: string): Promise<UserProfileRecord | null> {
    const profiles = await this.butterbaseService.listRows<UserProfileRecord>('user_profiles', {
      filters: {
        auth_user_id: `eq.${authUserId}`,
      },
      limit: 1,
    });

    return profiles[0] ?? null;
  }

  private async getProfileByAuthUserId(authUserId: string) {
    const profile = await this.findProfileByAuthUserId(authUserId);
    if (!profile) {
      throw new HttpException(
        {
          message: 'Account exists, but no ClipGuard role profile is linked to it yet.',
          code: 'CLIPGUARD_PROFILE_MISSING',
          remediation:
            'POST /api/auth/complete-profile with this Bearer token and body { "role": "manager" } or { "role": "worker", "managerEmail": "..." }.',
        },
        HttpStatus.UNAUTHORIZED,
      );
    }

    return profile;
  }

  private extractAccessToken(authorizationHeader: string) {
    const [type, token] = authorizationHeader.split(' ');
    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Authorization header must use Bearer token format.');
    }

    return token;
  }

  private async authRequest<T = Record<string, never>>(path: string, init: RequestInit): Promise<T> {
    let response: Response;

    try {
      response = await fetch(`${this.authBaseUrl}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
        },
      });
    } catch (error) {
      throw new ServiceUnavailableException('Butterbase auth is currently unreachable.', {
        cause: error,
      });
    }

    const rawBody = await response.text();
    const payload = rawBody ? this.safeParse(rawBody) : {};

    if (!response.ok) {
      const message = this.readError(payload, response.status);
      if (response.status === 409) {
        throw new ConflictException(message);
      }
      if (response.status === 400 || response.status === 404) {
        throw new BadRequestException(message);
      }
      if (response.status === 401) {
        throw new UnauthorizedException(message);
      }
      throw new ServiceUnavailableException(message);
    }

    return payload as T;
  }

  private safeParse(rawBody: string) {
    try {
      return JSON.parse(rawBody);
    } catch {
      return rawBody;
    }
  }

  private readError(payload: unknown, status: number) {
    if (typeof payload === 'string' && payload.trim()) {
      return payload;
    }

    if (payload && typeof payload === 'object') {
      const record = payload as Record<string, unknown>;
      const candidate = record.message ?? record.error;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate;
      }
    }

    return `Butterbase auth request failed with HTTP ${status}`;
  }
}
