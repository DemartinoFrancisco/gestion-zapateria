import { applyDecorators } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

/* Documentación que usa la clase controller de stock para que swagger se pueda visualizar correctamente.*/

export function DocStock() {
  return applyDecorators(ApiTags('Stock'));
}

export function DocCrearStock() {
  return applyDecorators(
    ApiOperation({
      summary: 'Registrar un talle y stock para un modelo de zapato',
    }),
    ApiResponse({
      status: 201,
      description: 'Registro de stock creado con éxito',
    }),
    ApiResponse({
      status: 400,
      description:
        'No se pueden registrar nuevos talles en un modelo inactivo',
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
    ApiOperation({ summary: 'Listar todos los registros de inventario' }),
    ApiResponse({
      status: 200,
      description: 'Listado completo del stock de talles',
    }),
  );
}

export function DocObtenerStockPorModelo() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Obtener todos los talles y stock de un modelo de zapato específico',
    }),
    ApiResponse({
      status: 200,
      description: 'Listado de talles y stock para el modelo indicado',
    }),
  );
}

export function DocObtenerStock() {
  return applyDecorators(
    ApiOperation({ summary: 'Obtener un registro de inventario por su ID' }),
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
        'Eliminar físicamente un registro de inventario (Hard Delete)',
    }),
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

