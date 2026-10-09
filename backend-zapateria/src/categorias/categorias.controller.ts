import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CategoriasService } from './categorias.service.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';

@ApiTags('Categorias')
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly categoriasService: CategoriasService) {}

  @Post()
  @ApiOperation({ summary: 'Registrar una nueva categoría' })
  @ApiResponse({ status: 201, description: 'Categoría creada con éxito' })
  @ApiResponse({ status: 409, description: 'El nombre de la categoría ya existe' })
  create(@Body() createCategoriaDto: CreateCategoriaDto) {
    return this.categoriasService.create(createCategoriaDto);
  }

  @Get()
  @ApiOperation({ summary: 'Obtener todas las categorías' })
  @ApiResponse({ status: 200, description: 'Listado completo de categorías' })
  findAll() {
    return this.categoriasService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar una categoría por su ID' })
  @ApiResponse({ status: 200, description: 'Categoría encontrada' })
  @ApiResponse({ status: 404, description: 'Categoría no encontrada' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar el nombre de una categoría' })
  @ApiResponse({ status: 200, description: 'Categoría actualizada con éxito' })
  @ApiResponse({ status: 404, description: 'Categoría no encontrada' })
  @ApiResponse({ status: 409, description: 'El nombre nuevo ya está en uso' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCategoriaDto: UpdateCategoriaDto,
  ) {
    return this.categoriasService.update(id, updateCategoriaDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar una categoría (Hard Delete)' })
  @ApiResponse({ status: 200, description: 'Categoría eliminada con éxito' })
  @ApiResponse({ status: 404, description: 'Categoría no encontrada' })
  @ApiResponse({
    status: 409,
    description: 'No se puede borrar porque tiene zapatos asociados',
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.remove(id);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta especial: inactivación (Baja lógica) masiva de zapatos pertenecientes a la categoría
  // ───────────────────────────────────────────────────────────────────────────
  @Patch(':id/inactivar-zapatos')
  @ApiOperation({
    summary: 'Inactivar (baja lógica) todos los zapatos asociados a esta categoría',
  })
  @ApiResponse({ status: 200, description: 'Zapatos inactivados exitosamente' })
  @ApiResponse({ status: 404, description: 'Categoría no encontrada' })
  inactivarZapatos(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.inactivarZapatos(id);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta especial: Reactivación masiva de zapatos pertenecientes a la categoría
  // ───────────────────────────────────────────────────────────────────────────
  @Patch(':id/activar-zapatos')
  @ApiOperation({
    summary: 'Activar (reactivación masiva) de todos los zapatos asociados a esta categoría',
  })
  @ApiResponse({ status: 200, description: 'Zapatos reactivados exitosamente' })
  @ApiResponse({ status: 404, description: 'Categoría no encontrada' })
  activarZapatos(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.activarZapatos(id);
  }
}

