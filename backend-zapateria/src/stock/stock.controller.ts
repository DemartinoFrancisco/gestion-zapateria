import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { StockService } from './stock.service.js';
import { CreateStockDto } from './dto/create-stock.dto.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import {
  DocStock,
  DocCrearStock,
  DocListarStock,
  DocObtenerStockPorModelo,
  DocObtenerStock,
  DocEliminarStock,
} from './decorators-swagger/swagger-stock.decorator.js';

@DocStock()
@Controller('stock')
export class StockController {
  constructor(private readonly stockService: StockService) {}

  @Post()
  @DocCrearStock()
  create(@Body() createStockDto: CreateStockDto) {
    return this.stockService.create(createStockDto);
  }

  @Get()
  @DocListarStock()
  findAll(@Query() paginacionDto: PaginacionDto) {
    return this.stockService.findAll(paginacionDto);
  }

    // ───────────────────────────────────────────────────────────────────────────
  // GET /stock/modelo/:id_modelo — Busca talles y stock por modelo de zapato.
  // NOTA: Debe declararse ANTES de ':id'. Express evalúa las rutas de arriba hacia
  // abajo; las rutas específicas deben ir antes de los comodines genéricos como
  // ':id' para evitar que estos intercepten la petición por error.
  // ─────────────────────────────────────────────────────────────────────────────
  @Get('modelo/:id_modelo')
  @DocObtenerStockPorModelo()
  findByModelo(@Param('id_modelo', ParseIntPipe) id_modelo: number) {
    return this.stockService.findByModelo(id_modelo);
  }

  @Get(':id')
  @DocObtenerStock()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.stockService.findOne(id);
  }

  @Delete(':id')
  @DocEliminarStock()
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.stockService.remove(id);
  }
}
