import { IsEmail, IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class SignupDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message: 'Password must include uppercase, lowercase, a number, and a special character.',
  })
  password!: string;

  @IsString()
  @MaxLength(120)
  displayName!: string;

  @IsEnum(['manager', 'worker'])
  role!: 'manager' | 'worker';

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
