import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CreateProcedureDto } from './dto/create-procedure.dto';
import { ProceduresService } from './procedures.service';

@Controller('procedures')
export class ProceduresController {
  constructor(private readonly proceduresService: ProceduresService) {}

  @Post('ingest')
  async ingestProcedure(@Body() dto: CreateProcedureDto) {
    return this.proceduresService.createProcedure(dto);
  }

  @Get(':id')
  async getProcedure(@Param('id') id: string) {
    return this.proceduresService.getProcedure(id);
  }
}
