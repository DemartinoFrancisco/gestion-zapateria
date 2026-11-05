import { applyDecorators } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiParam,
  ApiBadRequestResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

/* Documentación que usa la clase controller de stock para que swagger se pueda visualizar correctamente.*/

export function DocStock() {
  return applyDecorators(ApiTags('Stock'), ApiBearerAuth());
}

export function DocCrearStock() {
  return applyDecorators(
    ApiOperation({
      summary: 'Registrar un talle para un modelo de zapato (inicializado con stock 0)',
    }),
    ApiResponse({
      status: 201,
      description: 'Talle registrado en inventario con éxito (stock inicial: 0)',
    }),
    ApiResponse({
      status: 400,
      description:
        'No se pueden registrar nuevos talles en un modelo inactivo o datos inválidos',
    }),
    ApiResponse({
      status: 404,
      description: 'El modelo de zapato especificado no existe',
    }),
    ApiResponse({
      status: 409,
      description: 'Este zapato ya tiene este talle registrado',
    }),
  );
}

export function DocListarStock() {
  return applyDecorators(
    ApiOperation({
      summary: 'Listar registros de inventario con paginación y filtros',
    }),
    ApiQuery({ name: 'page', required: false, type: Number, description: 'Número de página (default: 1)' }),
    ApiQuery({ name: 'limit', required: false, type: Number, description: 'Resultados por página (máx: 100, default: 20)' }),
    ApiQuery({ name: 'id_marca', required: false, type: Number, description: 'Filtrar por ID exacto de marca' }),
    ApiQuery({ name: 'marca', required: false, type: String, description: 'Filtrar por nombre parcial de marca' }),
    ApiQuery({ name: 'id_categoria', required: false, type: Number, description: 'Filtrar por ID exacto de categoría' }),
    ApiQuery({ name: 'categoria', required: false, type: String, description: 'Filtrar por nombre parcial de categoría' }),
    ApiQuery({ name: 'id_modelo', required: false, type: Number, description: 'Filtrar por ID exacto de modelo' }),
    ApiQuery({ name: 'search', required: false, type: String, description: 'Filtrar por nombre parcial del modelo' }),
    ApiQuery({ name: 'talle', required: false, type: Number, description: 'Filtrar por número exacto de talle' }),
    ApiQuery({ name: 'stock_actual', required: false, type: Number, description: 'Filtrar por cantidad exacta de stock' }),
    ApiQuery({ name: 'stockMin', required: false, type: Number, description: 'Filtrar por cantidad mínima en stock (ej. 1)' }),
    ApiQuery({ name: 'stockMax', required: false, type: Number, description: 'Filtrar por cantidad máxima en stock (ej. 6, o 0 para agotados)' }),
    ApiResponse({
      status: 200,
      description: 'Listado paginado y filtrado del stock',
    }),
    ApiBadRequestResponse({
      description: 'Parámetros de consulta inválidos o límite mayor a 100',
    }),
  );
}

export function DocObtenerStockPorModelo() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Listar todos los talles y stock de un modelo de zapato específico',
    }),
    ApiParam({ name: 'id_modelo', type: Number }),
    ApiResponse({
      status: 200,
      description: 'Listado de talles y stock para el modelo indicado',
    }),
    ApiResponse({
      status: 404,
      description: 'El modelo de zapato especificado no existe',
    }),
  );
}

export function DocObtenerStock() {
  return applyDecorators(
    ApiOperation({ summary: 'Obtener un registro de inventario por su ID' }),
    ApiParam({ name: 'id', type: Number }),
    ApiResponse({
      status: 200,
      description: 'Registro de inventario encontrado',
    }),
    ApiResponse({ status: 404, description: 'Registro no encontrado' }),
  );
}

export function DocEliminarStock() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Eliminar físicamente un registro de inventario (no debe tener movimientos)',
    }),
    ApiParam({ name: 'id', type: Number }),
    ApiResponse({
      status: 200,
      description: 'Registro de stock eliminado con éxito',
    }),
    ApiResponse({ status: 404, description: 'Registro no encontrado' }),
    ApiResponse({
      status: 409,
      description:
        'No se puede eliminar el talle porque ya posee movimientos de stock en el historial de auditoría',
    }),
  );
}
