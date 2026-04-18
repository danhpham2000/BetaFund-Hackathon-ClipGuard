import { IsEnum, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class ObservationDto {
  @IsString()
  stepLabel!: string;

  @IsEnum(['observed', 'not_observed', 'uncertain'])
  status!: 'observed' | 'not_observed' | 'uncertain';

  @IsOptional()
  @IsString()
  timestamp?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
