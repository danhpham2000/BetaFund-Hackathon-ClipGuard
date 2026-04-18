import { IsInt, IsOptional, IsString, IsUUID, Matches, MaxLength, Min } from 'class-validator';

export class WorkerSubmitDto {
  @IsUUID()
  procedureId!: string;

  @IsUUID()
  videoObjectId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  videoFilename?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  videoDurationSeconds?: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  imessageContact?: string;

  /** BCP-47 language code for TTS coaching (e.g. "en", "es", "zh", "pt", "vi") */
  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2}(-[A-Z]{2})?$/, { message: 'language must be a BCP-47 code such as en, es, zh, pt-BR' })
  language?: string;
}
