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
import { StockService } from './stock.service.js';
import { CreateStockDto } from './dto/create-stock.dto.js';
import { UpdateStockDto } from './dto/update-stock.dto.js';

@ApiTags('Stock')
@Controller('stock')
export class StockController {
  constructor(private readonly stockService: StockService) {}

  @Post()
  @ApiOperation({ summary: 'Registrar un talle y stock para un modelo de zapato' })
  @ApiResponse({ status: 201, description: 'Registro de stock creado con éxito' })
  @ApiResponse({
    status: 400,
    description: 'No se pueden registrar nuevos talles en un modelo inactivo',
  })
  @ApiResponse({
    status: 404,
    description: 'El modelo de zapato especificado no existe',
  })
  @ApiResponse({
    status: 409,
    description: 'Este zapato ya tiene este talle registrado',
  })
  create(@Body() createStockDto: CreateStockDto) {
    return this.stockService.create(createStockDto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar todos los registros de inventario' })
  @ApiResponse({
    status: 200,
    description: 'Listado completo del stock de talles',
  })
  findAll() {
    return this.stockService.findAll();
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ruta especial: Buscar todos los talles y stock por modelo de zapato
  // Se declara antes de :id para evitar colisiones en el router de Express/NestJS
  // ───────────────────────────────────────────────────────────────────────────
  @Get('modelo/:id_modelo')
  @ApiOperation({
    summary: 'Obtener todos los talles y stock de un modelo de zapato específico',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado de talles y stock para el modelo indicado',
  })
  findByModelo(@Param('id_modelo', ParseIntPipe) id_modelo: number) {
    return this.stockService.findByModelo(id_modelo);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un registro de inventario por su ID' })
  @ApiResponse({ status: 200, description: 'Registro de inventario encontrado' })
  @ApiResponse({ status: 404, description: 'Registro no encontrado' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.stockService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar la cantidad de stock de un registro de inventario' })
  @ApiResponse({
    status: 200,
    description: 'Registro de stock actualizado con éxito',
  })
  @ApiResponse({ status: 404, description: 'Registro no encontrado' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateStockDto: UpdateStockDto,
  ) {
    return this.stockService.update(id, updateStockDto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Eliminar físicamente un registro de inventario (Hard Delete)',
  })
  @ApiResponse({
    status: 200,
    description: 'Registro de stock eliminado con éxito',
  })
  @ApiResponse({ status: 404, description: 'Registro no encontrado' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.stockService.remove(id);
  }
}

