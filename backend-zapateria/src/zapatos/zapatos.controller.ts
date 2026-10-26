import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { ZapatosService } from './zapatos.service.js';
import { CreateZapatoDto } from './dto/create-zapato.dto.js';
import { UpdateZapatoDto } from './dto/update-zapato.dto.js';
import { FilterZapatosDto } from './dto/filter-zapatos.dto.js';
import { AjustarPreciosDto } from './dto/ajustar-precios.dto.js';
import {
  DocZapatos,
  DocCrearZapato,
  DocAjustarPrecios,
  DocListarZapatos,
  DocObtenerZapato,
  DocActualizarZapato,
  DocActivarZapato,
  DocEliminarZapato,
} from './decorators-swagger/swagger-zapatos.decorator.js';

@DocZapatos()
@Controller('zapatos')
export class ZapatosController {
  constructor(private readonly zapatosService: ZapatosService) {}

  @Post()
  @DocCrearZapato()
  create(@Body() createZapatoDto: CreateZapatoDto) {
    return this.zapatosService.create(createZapatoDto);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PATCH /zapatos/ajustar-precios — Ajuste masivo por porcentaje
  // ─────────────────────────────────────────────────────────────────────────
  @Patch('ajustar-precios')
  @DocAjustarPrecios()
  ajustarPrecios(@Body() ajustarPreciosDto: AjustarPreciosDto) {
    return this.zapatosService.ajustarPrecios(ajustarPreciosDto);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // GET /zapatos — lista con filtros opcionales y paginación
  // ─────────────────────────────────────────────────────────────────────────
  @Get()
  @DocListarZapatos()
  findAll(@Query() filtros: FilterZapatosDto) {
    return this.zapatosService.findAll(filtros);
  }

  @Get(':id')
  @DocObtenerZapato()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.zapatosService.findOne(id);
  }

  @Patch(':id')
  @DocActualizarZapato()
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateZapatoDto: UpdateZapatoDto,
  ) {
    return this.zapatosService.update(id, updateZapatoDto);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PATCH /zapatos/:id/activar — Reactivación individual de un modelo de zapato
  // ─────────────────────────────────────────────────────────────────────────
  @Patch(':id/activar')
  @DocActivarZapato()
  activar(@Param('id', ParseIntPipe) id: number) {
    return this.zapatosService.activar(id);
  }

  @Delete(':id')
  @DocEliminarZapato()
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.zapatosService.remove(id);
  }
}
