import { IsEmail, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * For accounts that have Butterbase auth but no `user_profiles` row (e.g. signup failed
 * after auth was created). Call with the same Bearer token you use for /me.
 */
export class CompleteProfileDto {
  @IsEnum(['manager', 'worker'])
  role!: 'manager' | 'worker';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @IsOptional()
  @IsEmail()
  managerEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  externalWorkerId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  workerRole?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  zone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  imessageContact?: string;
}
