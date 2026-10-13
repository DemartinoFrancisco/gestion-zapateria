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
import {
  ApiTags,
  ApiOperation,
  ApiQuery,
  ApiParam,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { ZapatosService } from './zapatos.service.js';
import { CreateZapatoDto } from './dto/create-zapato.dto.js';
import { UpdateZapatoDto } from './dto/update-zapato.dto.js';
import { FilterZapatosDto } from './dto/filter-zapatos.dto.js';
import { AjustarPreciosDto } from './dto/ajustar-precios.dto.js';

@ApiTags('Zapatos')
@Controller('zapatos')
export class ZapatosController {
  constructor(private readonly zapatosService: ZapatosService) {}

  @Post()
  @ApiOperation({ summary: 'Registrar un nuevo modelo de zapato' })
  @ApiCreatedResponse({ description: 'Modelo de zapato creado con éxito' })
  @ApiBadRequestResponse({ description: 'Datos de entrada inválidos o incompletos' })
  @ApiConflictResponse({ description: 'Ya existe un modelo con ese nombre para la marca especificada' })
  create(@Body() createZapatoDto: CreateZapatoDto) {
    return this.zapatosService.create(createZapatoDto);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PATCH /zapatos/ajustar-precios — Ajuste masivo por porcentaje
  // ─────────────────────────────────────────────────────────────────────────
  @Patch('ajustar-precios')
  @ApiOperation({ summary: 'Ajuste masivo de precios por porcentaje' })
  @ApiOkResponse({ description: 'Precios ajustados con éxito o sin registros afectados' })
  @ApiBadRequestResponse({ description: 'Porcentaje fuera de rango (-99 a 1000) o filtros inválidos' })
  ajustarPrecios(@Body() ajustarPreciosDto: AjustarPreciosDto) {
    return this.zapatosService.ajustarPrecios(ajustarPreciosDto);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // GET /zapatos — lista con filtros opcionales y paginación
  // ─────────────────────────────────────────────────────────────────────────
  @Get()
  @ApiOperation({ summary: 'Listar zapatos con filtros opcionales y paginación' })
  @ApiQuery({ name: 'marca',      required: false, description: 'Filtrar por nombre de marca (coincidencia parcial). Ej: nike'   })
  @ApiQuery({ name: 'categoria',  required: false, description: 'Filtrar por nombre de categoría (coincidencia parcial). Ej: running' })
  @ApiQuery({ name: 'activo',     required: false, description: 'true = activos en catálogo (default) | false = dados de baja' })
  @ApiQuery({ name: 'precioMin',  required: false, description: 'Precio mínimo inclusive. Ej: 50000'                             })
  @ApiQuery({ name: 'precioMax',  required: false, description: 'Precio máximo inclusive. Ej: 100000'                            })
  @ApiQuery({ name: 'page',       required: false, description: 'Número de página (default: 1)',                type: Number       })
  @ApiQuery({ name: 'limit',      required: false, description: 'Resultados por página, máx 100 (default: 20)', type: Number       })
  @ApiOkResponse({ description: 'Listado de zapatos obtenido con éxito' })
  @ApiBadRequestResponse({ description: 'Parámetros de consulta (query params) inválidos' })
  findAll(@Query() filtros: FilterZapatosDto) {
    return this.zapatosService.findAll(filtros);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar un modelo de zapato activo por su ID' })
  @ApiParam({ name: 'id', description: 'ID único del modelo de zapato', type: Number })
  @ApiOkResponse({ description: 'Modelo de zapato encontrado' })
  @ApiNotFoundResponse({ description: 'El zapato no fue encontrado o está inactivo' })
  @ApiBadRequestResponse({ description: 'El ID ingresado debe ser un número entero' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.zapatosService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar un modelo de zapato existente' })
  @ApiParam({ name: 'id', description: 'ID único del modelo de zapato', type: Number })
  @ApiOkResponse({ description: 'Modelo de zapato actualizado con éxito' })
  @ApiNotFoundResponse({ description: 'El zapato especificado no fue encontrado' })
  @ApiBadRequestResponse({ description: 'Datos de actualización inválidos o ID no numérico' })
  @ApiConflictResponse({ description: 'El nuevo nombre ya existe para esa marca' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateZapatoDto: UpdateZapatoDto,
  ) {
    return this.zapatosService.update(id, updateZapatoDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar lógicamente un modelo de zapato (activo: false)' })
  @ApiParam({ name: 'id', description: 'ID único del modelo de zapato', type: Number })
  @ApiOkResponse({ description: 'Modelo de zapato dado de baja con éxito' })
  @ApiNotFoundResponse({ description: 'El zapato especificado no fue encontrado o ya está inactivo' })
  @ApiBadRequestResponse({ description: 'El ID ingresado debe ser un número entero' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.zapatosService.remove(id);
  }
}
