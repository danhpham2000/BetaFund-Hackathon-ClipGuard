import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewSubmissionDto {
  @IsEnum(['approved', 'needs_follow_up'])
  status!: 'approved' | 'needs_follow_up';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
