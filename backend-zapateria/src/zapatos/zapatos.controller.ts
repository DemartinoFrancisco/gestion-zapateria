import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { ApiTags, ApiQuery }                                         from '@nestjs/swagger';
import { ZapatosService }                                            from './zapatos.service.js';
import { CreateZapatoDto }                                           from './dto/create-zapato.dto.js';
import { UpdateZapatoDto }                                           from './dto/update-zapato.dto.js';
import { FilterZapatosDto }                                          from './dto/filter-zapatos.dto.js';
import { AjustarPreciosDto }                                         from './dto/ajustar-precios.dto.js';

@ApiTags('Zapatos')
@Controller('zapatos')
export class ZapatosController {
  constructor(private readonly zapatosService: ZapatosService) {}

  @Post()
  create(@Body() createZapatoDto: CreateZapatoDto) {
    return this.zapatosService.create(createZapatoDto);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PATCH /zapatos/ajustar-precios — Ajuste masivo por porcentaje
  // Ejemplos:
  //   { "porcentaje": 10 }                                          → +10% a todos
  //   { "porcentaje": -15, "marca": "Nike" }                        → -15% solo a Nike
  //   { "porcentaje": 5, "categoria": "Running", "precioMax": 80000 }
  // ─────────────────────────────────────────────────────────────────────────
  @Patch('ajustar-precios')
  ajustarPrecios(@Body() ajustarPreciosDto: AjustarPreciosDto) {
    return this.zapatosService.ajustarPrecios(ajustarPreciosDto);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // GET /zapatos — lista con filtros opcionales
  // Ejemplos:
  //   GET /zapatos                              → todos los activos
  //   GET /zapatos?marca=nike                   → activos de Nike
  //   GET /zapatos?categoria=running&precioMax=90000
  //   GET /zapatos?precioMin=50000&precioMax=100000
  //   GET /zapatos?activo=false                 → todos los inactivos (baja lógica)
  // ─────────────────────────────────────────────────────────────────────────
  @Get()
  @ApiQuery({ name: 'marca',      required: false, description: 'Filtrar por nombre de marca (texto parcial(con escribir una parte ya muestra resultados)). Ej: nike'         })
  @ApiQuery({ name: 'categoria',  required: false, description: 'Filtrar por nombre de categoría (texto parcial(con escribir una parte ya muestra resultados)). Ej: running'   })
  @ApiQuery({ name: 'activo',     required: false, description: 'true = activos (default) | false = dados de baja lógica'        })
  @ApiQuery({ name: 'precioMin',  required: false, description: 'Precio mínimo (inclusive). Ej: 50000'                           })
  @ApiQuery({ name: 'precioMax',  required: false, description: 'Precio máximo (inclusive). Ej: 100000'                          })
  findAll(@Query() filtros: FilterZapatosDto) {
    return this.zapatosService.findAll(filtros);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.zapatosService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateZapatoDto: UpdateZapatoDto) {
    return this.zapatosService.update(+id, updateZapatoDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.zapatosService.remove(+id);
  }
}
