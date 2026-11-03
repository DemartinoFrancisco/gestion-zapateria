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

  // Listado paginado con filtros (fechas, tipo, id_marca, id_categoria, id_modelo, id_inventario)
  @Get()
  @DocListarMovimientos()
  findAll(@Query() filtros: FilterMovimientosDto) {
    return this.movimientosService.findAll(filtros);
  }

  @Get(':id')
  @DocObtenerMovimiento()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.movimientosService.findOne(id);
  }
}
