import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, Matches, ValidateNested } from 'class-validator';
import { ObservationDto } from './observation.dto';

export class AnalyzeSubmissionDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ObservationDto)
  observations?: ObservationDto[];

  @IsOptional()
  @IsString()
  analysisSource?: string;

  /** BCP-47 language code for TTS coaching (e.g. "en", "es", "zh", "pt", "vi") */
  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2}(-[A-Z]{2})?$/, { message: 'language must be a BCP-47 code such as en, es, zh, pt-BR' })
  language?: string;
}
