import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { MovimientosService } from './movimientos.service.js';
import { CreateMovimientoDto } from './dto/create-movimiento.dto.js';
import { FilterMovimientosDto } from './dto/filter-movimientos.dto.js';
import {
  DocMovimientos,
  DocCrearMovimiento,
  DocListarMovimientos,
  DocFiltrarPorInventario,
  DocFiltrarPorModelo,
  DocFiltrarPorMarca,
  DocFiltrarPorCategoria,
  DocObtenerMovimiento,
} from './decorators-swagger/swagger-movimientos.decorator.js';

@DocMovimientos()
@Controller('movimientos')
export class MovimientosController {
  constructor(private readonly movimientosService: MovimientosService) {}

  @Post()
  @DocCrearMovimiento()
  create(@Body() createMovimientoDto: CreateMovimientoDto) {
    return this.movimientosService.create(createMovimientoDto);
  }

  @Get()
  @DocListarMovimientos()
  findAll(@Query() filtros: FilterMovimientosDto) {
    return this.movimientosService.findAll(filtros);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // filtrado de movimientos por ID de inventario, modelo, marca y categoría
  // Se declaran antes de :id para evitar colisiones en el router de NestJS/Express
  // ───────────────────────────────────────────────────────────────────────────

  @Get('inventario/:id_inventario')
  @DocFiltrarPorInventario()
  findByInventario(
    @Param('id_inventario', ParseIntPipe) id_inventario: number,
  ) {
    return this.movimientosService.findByInventario(id_inventario);
  }

  @Get('modelo/:id_modelo')
  @DocFiltrarPorModelo()
  findByModelo(@Param('id_modelo', ParseIntPipe) id_modelo: number) {
    return this.movimientosService.findByModelo(id_modelo);
  }

  @Get('marca/:id_marca')
  @DocFiltrarPorMarca()
  findByMarca(@Param('id_marca', ParseIntPipe) id_marca: number) {
    return this.movimientosService.findByMarca(id_marca);
  }

  @Get('categoria/:id_categoria')
  @DocFiltrarPorCategoria()
  findByCategoria(
    @Param('id_categoria', ParseIntPipe) id_categoria: number,
  ) {
    return this.movimientosService.findByCategoria(id_categoria);
  }

  @Get(':id')
  @DocObtenerMovimiento()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.movimientosService.findOne(id);
  }
}
