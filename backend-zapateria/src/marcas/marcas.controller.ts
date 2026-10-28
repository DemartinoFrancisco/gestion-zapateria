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
import { MarcasService } from './marcas.service.js';
import { CreateMarcaDto } from './dto/create-marca.dto.js';
import { UpdateMarcaDto } from './dto/update-marca.dto.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import {
  DocMarcas,
  DocCrearMarca,
  DocListarMarcas,
  DocObtenerMarca,
  DocActualizarMarca,
  DocEliminarMarca,
  DocInactivarZapatos,
  DocActivarZapatos,
} from './decorators-swagger/swagger-marcas.decorator.js';

@DocMarcas()
@Controller('marcas')
export class MarcasController {
  constructor(private readonly marcasService: MarcasService) {}

  @Post()
  @DocCrearMarca()
  create(@Body() createMarcaDto: CreateMarcaDto) {
    return this.marcasService.create(createMarcaDto);
  }

  @Get()
  @DocListarMarcas()
  findAll(@Query() paginacionDto: PaginacionDto) {
    return this.marcasService.findAll(paginacionDto);
  }

  @Get(':id')
  @DocObtenerMarca()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.marcasService.findOne(id);
  }

  @Patch(':id')
  @DocActualizarMarca()
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateMarcaDto: UpdateMarcaDto,
  ) {
    return this.marcasService.update(id, updateMarcaDto);
  }

  @Delete(':id')
  @DocEliminarMarca()
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.marcasService.remove(id);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta extra: Inactivar (borrado lógico masivo) todos los zapatos de la marca
  // ───────────────────────────────────────────────────────────────────────────
  @Patch(':id/inactivar-zapatos')
  @DocInactivarZapatos()
  inactivarZapatos(@Param('id', ParseIntPipe) id: number) {
    return this.marcasService.inactivarZapatos(id);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta extra: Activar (reactivación masiva) todos los zapatos de la marca
  // ───────────────────────────────────────────────────────────────────────────
  @Patch(':id/activar-zapatos')
  @DocActivarZapatos()
  activarZapatos(@Param('id', ParseIntPipe) id: number) {
    return this.marcasService.activarZapatos(id);
  }
}
