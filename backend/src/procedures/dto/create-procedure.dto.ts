import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateProcedureDto {
  @IsString()
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  role?: string;

  @IsOptional()
  @IsString()
  @MaxLength(63)
  procedureCode?: string;

  @IsOptional()
  @IsUUID()
  sopObjectId?: string;

  @IsOptional()
  @IsString()
  @MinLength(20)
  sopText?: string;
}
