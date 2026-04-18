import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
  IsInt,
  Matches,
} from 'class-validator';
import { ObservationDto } from './observation.dto';

export class CreateSubmissionDto {
  @IsString()
  @MaxLength(80)
  workerExternalId!: string;

  @IsString()
  @MaxLength(120)
  workerName!: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  zone?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  imessageContact?: string;

  @IsOptional()
  @IsEnum(['imessage'])
  deliveryChannel?: 'imessage';

  @IsUUID()
  procedureId!: string;

  @IsUUID()
  videoObjectId!: string;

  @IsOptional()
  @IsString()
  videoFilename?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  videoDurationSeconds?: number;

  @IsOptional()
  @IsString()
  sourceType?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ObservationDto)
  observations?: ObservationDto[];

  /** BCP-47 language code for TTS coaching (e.g. "en", "es", "zh", "pt", "vi") */
  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2}(-[A-Z]{2})?$/, { message: 'language must be a BCP-47 code such as en, es, zh, pt-BR' })
  language?: string;
}
