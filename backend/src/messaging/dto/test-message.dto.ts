import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class TestMessageDto {
  @IsEnum(['imessage'])
  channel!: 'imessage';

  @IsString()
  @MaxLength(120)
  to!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  message?: string;
}
