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
import { MarcasService } from './marcas.service.js';
import { CreateMarcaDto } from './dto/create-marca.dto.js';
import { UpdateMarcaDto } from './dto/update-marca.dto.js';

@ApiTags('Marcas')
@Controller('marcas')
export class MarcasController {
  constructor(private readonly marcasService: MarcasService) {}

  @Post()
  @ApiOperation({ summary: 'Registrar una nueva marca' })
  @ApiResponse({ status: 201, description: 'Marca creada con éxito' })
  @ApiResponse({ status: 409, description: 'El nombre de la marca ya existe' })
  create(@Body() createMarcaDto: CreateMarcaDto) {
    return this.marcasService.create(createMarcaDto);
  }

  @Get()
  @ApiOperation({ summary: 'Obtener todas las marcas' })
  @ApiResponse({ status: 200, description: 'Listado completo de marcas' })
  findAll() {
    return this.marcasService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar una marca por su ID' })
  @ApiResponse({ status: 200, description: 'Marca encontrada' })
  @ApiResponse({ status: 404, description: 'Marca no encontrada' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.marcasService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar el nombre de una marca' })
  @ApiResponse({ status: 200, description: 'Marca actualizada con éxito' })
  @ApiResponse({ status: 404, description: 'Marca no encontrada' })
  @ApiResponse({ status: 409, description: 'El nombre nuevo ya está en uso' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateMarcaDto: UpdateMarcaDto,
  ) {
    return this.marcasService.update(id, updateMarcaDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar una marca (Hard Delete)' })
  @ApiResponse({ status: 200, description: 'Marca eliminada con éxito' })
  @ApiResponse({ status: 404, description: 'Marca no encontrada' })
  @ApiResponse({
    status: 409,
    description: 'No se puede eliminar porque tiene zapatos asociados',
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.marcasService.remove(id);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta extra: Inactivar (borrado lógico masivo) de todos los zapatos de la marca
  // ───────────────────────────────────────────────────────────────────────────
  @Patch(':id/inactivar-zapatos')
  @ApiOperation({
    summary: 'Inactivar (baja lógica) todos los zapatos asociados a esta marca',
  })
  @ApiResponse({ status: 200, description: 'Zapatos inactivados exitosamente' })
  @ApiResponse({ status: 404, description: 'Marca no encontrada' })
  inactivarZapatos(@Param('id', ParseIntPipe) id: number) {
    return this.marcasService.inactivarZapatos(id);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta extra: Activar (reactivación masiva) de todos los zapatos de la marca
  // ───────────────────────────────────────────────────────────────────────────
  @Patch(':id/activar-zapatos')
  @ApiOperation({
    summary: 'Activar (reactivación masiva) de todos los zapatos asociados a esta marca',
  })
  @ApiResponse({ status: 200, description: 'Zapatos reactivados exitosamente' })
  @ApiResponse({ status: 404, description: 'Marca no encontrada' })
  activarZapatos(@Param('id', ParseIntPipe) id: number) {
    return this.marcasService.activarZapatos(id);
  }
}

