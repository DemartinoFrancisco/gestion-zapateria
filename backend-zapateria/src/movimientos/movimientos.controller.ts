import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { movimientos_stock_tipo } from '@prisma/client';
import { MovimientosService } from './movimientos.service.js';
import { CreateMovimientoDto } from './dto/create-movimiento.dto.js';
import { FilterMovimientosDto } from './dto/filter-movimientos.dto.js';

@ApiTags('Movimientos')
@Controller('movimientos')
export class MovimientosController {
  constructor(private readonly movimientosService: MovimientosService) {}

  @Post()
  @ApiOperation({
    summary:
      'Registrar un movimiento de stock inmutable (INGRESO / SALIDA) con actualización automática de inventario',
  })
  @ApiResponse({
    status: 201,
    description: 'Movimiento registrado y stock actualizado con éxito',
  })
  @ApiResponse({
    status: 400,
    description:
      'Stock insuficiente para realizar la salida o datos de entrada inválidos',
  })
  @ApiResponse({
    status: 404,
    description: 'El registro de inventario especificado no existe',
  })
  create(@Body() createMovimientoDto: CreateMovimientoDto) {
    return this.movimientosService.create(createMovimientoDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar historial de movimientos con filtros opcionales (rango de fechas, tipo) y paginación',
  })
  @ApiQuery({ name: 'fechaDesde', required: false, description: 'Fecha inicial (formato ISO: YYYY-MM-DD). Ej: 2026-10-01' })
  @ApiQuery({ name: 'fechaHasta', required: false, description: 'Fecha final (formato ISO: YYYY-MM-DD). Ej: 2026-10-31' })
  @ApiQuery({ name: 'tipo',       required: false, enum: movimientos_stock_tipo, description: 'Tipo de movimiento (INGRESO o SALIDA)' })
  @ApiQuery({ name: 'page',       required: false, description: 'Número de página (default: 1)',                type: Number })
  @ApiQuery({ name: 'limit',      required: false, description: 'Resultados por página, máx 100 (default: 20)', type: Number })
  @ApiResponse({
    status: 200,
    description: 'Listado de movimientos filtrados y ordenados cronológicamente',
  })
  findAll(@Query() filtros: FilterMovimientosDto) {
    return this.movimientosService.findAll(filtros);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // filtrado de movimientos por ID de inventario, modelo, marca y categoría
  // Se declaran antes de :id para evitar colisiones en el router de NestJS/Express
  // ───────────────────────────────────────────────────────────────────────────

  @Get('inventario/:id_inventario')
  @ApiOperation({
    summary: 'Filtrar movimientos de stock por ID de inventario (talle específico)',
  })
  @ApiParam({
    name: 'id_inventario',
    type: Number,
    description: 'ID del registro de stock en inventario_talles',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado de movimientos asociados al registro de inventario',
  })
  findByInventario(
    @Param('id_inventario', ParseIntPipe) id_inventario: number,
  ) {
    return this.movimientosService.findByInventario(id_inventario);
  }

  @Get('modelo/:id_modelo')
  @ApiOperation({
    summary: 'Filtrar movimientos de stock por ID de modelo de zapato',
  })
  @ApiParam({
    name: 'id_modelo',
    type: Number,
    description: 'ID del modelo de zapato',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado de movimientos asociados a todos los talles del modelo',
  })
  findByModelo(@Param('id_modelo', ParseIntPipe) id_modelo: number) {
    return this.movimientosService.findByModelo(id_modelo);
  }

  @Get('marca/:id_marca')
  @ApiOperation({
    summary: 'Filtrar movimientos de stock por ID de marca',
  })
  @ApiParam({
    name: 'id_marca',
    type: Number,
    description: 'ID de la marca',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado de movimientos asociados a la marca especificada',
  })
  findByMarca(@Param('id_marca', ParseIntPipe) id_marca: number) {
    return this.movimientosService.findByMarca(id_marca);
  }

  @Get('categoria/:id_categoria')
  @ApiOperation({
    summary: 'Filtrar movimientos de stock por ID de categoría',
  })
  @ApiParam({
    name: 'id_categoria',
    type: Number,
    description: 'ID de la categoría',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado de movimientos asociados a la categoría especificada',
  })
  findByCategoria(
    @Param('id_categoria', ParseIntPipe) id_categoria: number,
  ) {
    return this.movimientosService.findByCategoria(id_categoria);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Obtener un movimiento de stock específico por su ID',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'ID del movimiento de stock',
  })
  @ApiResponse({
    status: 200,
    description: 'Detalle del movimiento encontrado',
  })
  @ApiResponse({
    status: 404,
    description: 'Movimiento no encontrado',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.movimientosService.findOne(id);
  }
}
