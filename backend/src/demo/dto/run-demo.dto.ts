import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class RunDemoDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  workerName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  workerExternalId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  zone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  imessageContact?: string;

  @IsOptional()
  @IsEnum(['imessage'])
  deliveryChannel?: 'imessage';
}
