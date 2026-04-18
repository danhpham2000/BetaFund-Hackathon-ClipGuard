import { UserProfileRecord } from '../types/clipguard';

export type AuthenticatedUser = {
  id: string;
  email: string;
  email_verified: boolean;
  display_name: string | null;
  avatar_url: string | null;
};

export type AuthSession = {
  accessToken: string;
  user: AuthenticatedUser;
  profile: UserProfileRecord;
};

export type AuthenticatedRequest = {
  headers: Record<string, string | string[] | undefined>;
  authSession?: AuthSession;
};
