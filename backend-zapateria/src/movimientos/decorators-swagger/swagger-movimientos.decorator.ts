import { applyDecorators } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBadRequestResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { movimientos_stock_tipo } from '@prisma/client';
import { Movimiento } from '../entities/movimiento.entity.js';

/* Documentación que usa la clase controller de movimientos para que swagger se pueda visualizar correctamente.*/

export function DocMovimientos() {
  return applyDecorators(ApiTags('Movimientos'), ApiBearerAuth());
}

export function DocCrearMovimiento() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Registrar un movimiento de stock (Ingreso / Egreso) con actualización automática de stock',
    }),
    ApiResponse({
      status: 201,
      description: 'Movimiento registrado y stock actualizado con éxito',
      type: Movimiento,
    }),
    ApiResponse({
      status: 400,
      description:
        'Stock insuficiente para realizar la salida o datos de entrada inválidos',
    }),
    ApiResponse({
      status: 404,
      description: 'El registro de inventario especificado no existe',
    }),
  );
}

export function DocListarMovimientos() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Listar historial de movimientos con filtros y paginación',
    }),
    ApiQuery({
      name: 'fechaDesde',
      required: false,
      description: 'Fecha inicial (formato ISO: YYYY-MM-DD). Ej: 2026-10-01',
    }),
    ApiQuery({
      name: 'fechaHasta',
      required: false,
      description: 'Fecha final (formato ISO: YYYY-MM-DD). Ej: 2026-10-31',
    }),
    ApiQuery({
      name: 'tipo',
      required: false,
      enum: movimientos_stock_tipo,
      description: 'Tipo de movimiento (INGRESO o SALIDA)',
    }),
    ApiQuery({
      name: 'id_marca',
      required: false,
      type: Number,
      description: 'Filtrar por ID de marca (exacto)',
    }),
    ApiQuery({
      name: 'marca',
      required: false,
      type: String,
      description: 'Filtrar por nombre parcial de marca',
    }),
    ApiQuery({
      name: 'id_categoria',
      required: false,
      type: Number,
      description: 'Filtrar por ID de categoría (exacto)',
    }),
    ApiQuery({
      name: 'categoria',
      required: false,
      type: String,
      description: 'Filtrar por nombre parcial de categoría',
    }),
    ApiQuery({
      name: 'id_modelo',
      required: false,
      type: Number,
      description: 'Filtrar por ID de modelo de zapato (exacto)',
    }),
    ApiQuery({
      name: 'search',
      required: false,
      type: String,
      description: 'Filtrar por nombre parcial del modelo',
    }),
    ApiQuery({
      name: 'id_inventario',
      required: false,
      type: Number,
      description: 'Filtrar por ID de inventario (talle puntual de un modelo)',
    }),
    ApiQuery({
      name: 'page',
      required: false,
      description: 'Número de página (default: 1)',
      type: Number,
    }),
    ApiQuery({
      name: 'limit',
      required: false,
      description:
        'Cantidad de resultados por página (tope máximo: 100, default: 20). Si supera 100, la solicitud será rechazada con 400 Bad Request.',
      type: Number,
    }),
    ApiResponse({
      status: 200,
      description:
        'Listado de movimientos filtrados y ordenados cronológicamente',
    }),
    ApiBadRequestResponse({
      description:
        'Parámetros de consulta inválidos o límite mayor a 100',
    }),
  );
}

export function DocObtenerMovimiento() {
  return applyDecorators(
    ApiOperation({
      summary: 'Obtener un movimiento de stock específico por su ID',
    }),
    ApiParam({
      name: 'id',
      type: Number,
    }),
    ApiResponse({
      status: 200,
      description: 'Detalle del movimiento encontrado',
      type: Movimiento,
    }),
    ApiResponse({
      status: 404,
      description: 'Movimiento no encontrado',
    }),
  );
}

