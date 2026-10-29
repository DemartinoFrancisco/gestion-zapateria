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
import { CategoriasService } from './categorias.service.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import {
  DocCategorias,
  DocCrearCategoria,
  DocListarCategorias,
  DocObtenerCategoria,
  DocActualizarCategoria,
  DocEliminarCategoria,
  DocInactivarZapatos,
  DocActivarZapatos,
} from './decorators-swagger/swagger-categorias.decorator.js';

@DocCategorias()
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly categoriasService: CategoriasService) {}

  @Post()
  @DocCrearCategoria()
  create(@Body() createCategoriaDto: CreateCategoriaDto) {
    return this.categoriasService.create(createCategoriaDto);
  }

  @Get()
  @DocListarCategorias()
  findAll(@Query() paginacionDto: PaginacionDto) {
    return this.categoriasService.findAll(paginacionDto);
  }

  @Get(':id')
  @DocObtenerCategoria()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.findOne(id);
  }

  @Patch(':id')
  @DocActualizarCategoria()
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCategoriaDto: UpdateCategoriaDto,
  ) {
    return this.categoriasService.update(id, updateCategoriaDto);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta especial: inactivación (Baja lógica) masiva de zapatos pertenecientes a la categoría
  // ───────────────────────────────────────────────────────────────────────────
  @Patch(':id/inactivar-zapatos')
  @DocInactivarZapatos()
  inactivarZapatos(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.inactivarZapatos(id);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta especial: Reactivación masiva de zapatos pertenecientes a la categoría
  // ───────────────────────────────────────────────────────────────────────────
  @Patch(':id/activar-zapatos')
  @DocActivarZapatos()
  activarZapatos(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.activarZapatos(id);
  }

  @Delete(':id')
  @DocEliminarCategoria()
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.remove(id);
  }
}
