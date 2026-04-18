import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

const MAX_UPLOAD_SIZE = 30 * 1024 * 1024;

export class CreateUploadUrlDto {
  @IsEnum(['sop_pdf', 'worker_video'])
  kind!: 'sop_pdf' | 'worker_video';

  @IsString()
  filename!: string;

  @IsString()
  contentType!: string;

  @IsInt()
  @Min(1)
  // The DTO allows the largest upload the backend accepts. The controller
  // still applies per-kind limits so SOP PDFs can stay stricter than videos.
  @Max(MAX_UPLOAD_SIZE)
  sizeBytes!: number;

  @IsOptional()
  @IsBoolean()
  public?: boolean;
}
