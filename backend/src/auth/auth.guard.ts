import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from './auth.service';
import { REQUIRED_ROLES_KEY } from './roles.decorator';
import { AuthenticatedRequest } from './auth.types';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawHeader = request.headers.authorization;
    const header = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!header) {
      throw new UnauthorizedException('Missing Authorization header');
    }

    const session = await this.authService.resolveSession(header);
    request.authSession = session;

    const requiredRoles =
      this.reflector.getAllAndOverride<Array<'manager' | 'worker'>>(REQUIRED_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredRoles.length && !requiredRoles.includes(session.profile.role)) {
      throw new ForbiddenException('This account does not have access to the requested portal.');
    }

    return true;
  }
}
