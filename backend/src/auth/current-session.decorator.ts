import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthSession } from './auth.types';

export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthSession | undefined => {
    const request = context.switchToHttp().getRequest();
    return request.authSession as AuthSession | undefined;
  },
);
