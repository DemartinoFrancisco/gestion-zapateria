import { applyDecorators } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBadRequestResponse,
} from '@nestjs/swagger';
import { movimientos_stock_tipo } from '@prisma/client';

/* Documentación que usa la clase controller de movimientos para que swagger se pueda visualizar correctamente.*/

export function DocMovimientos() {
  return applyDecorators(ApiTags('Movimientos'));
}

export function DocCrearMovimiento() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Registrar un movimiento de stock inmutable (INGRESO / SALIDA) con actualización automática de inventario',
    }),
    ApiResponse({
      status: 201,
      description: 'Movimiento registrado y stock actualizado con éxito',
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
        'Listar historial de movimientos con filtros opcionales (rango de fechas, tipo) y paginación',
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
        'Parámetros de consulta (query params) inválidos o límite mayor a 100',
    }),
  );
}

export function DocFiltrarPorInventario() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Filtrar movimientos de stock por ID de inventario (talle específico)',
    }),
    ApiParam({
      name: 'id_inventario',
      type: Number,
      description: 'ID del registro de stock en inventario_talles',
    }),
    ApiResponse({
      status: 200,
      description:
        'Listado de movimientos asociados al registro de inventario',
    }),
  );
}

export function DocFiltrarPorModelo() {
  return applyDecorators(
    ApiOperation({
      summary: 'Filtrar movimientos de stock por ID de modelo de zapato',
    }),
    ApiParam({
      name: 'id_modelo',
      type: Number,
      description: 'ID del modelo de zapato',
    }),
    ApiResponse({
      status: 200,
      description:
        'Listado de movimientos asociados a todos los talles del modelo',
    }),
  );
}

export function DocFiltrarPorMarca() {
  return applyDecorators(
    ApiOperation({
      summary: 'Filtrar movimientos de stock por ID de marca',
    }),
    ApiParam({
      name: 'id_marca',
      type: Number,
      description: 'ID de la marca',
    }),
    ApiResponse({
      status: 200,
      description: 'Listado de movimientos asociados a la marca especificada',
    }),
  );
}

export function DocFiltrarPorCategoria() {
  return applyDecorators(
    ApiOperation({
      summary: 'Filtrar movimientos de stock por ID de categoría',
    }),
    ApiParam({
      name: 'id_categoria',
      type: Number,
      description: 'ID de la categoría',
    }),
    ApiResponse({
      status: 200,
      description:
        'Listado de movimientos asociados a la categoría especificada',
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
      description: 'ID del movimiento de stock',
    }),
    ApiResponse({
      status: 200,
      description: 'Detalle del movimiento encontrado',
    }),
    ApiResponse({
      status: 404,
      description: 'Movimiento no encontrado',
    }),
  );
}

