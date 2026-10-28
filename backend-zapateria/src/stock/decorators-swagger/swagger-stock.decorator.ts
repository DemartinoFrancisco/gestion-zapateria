import { applyDecorators } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

/* Documentación que usa la clase controller de stock para que swagger se pueda visualizar correctamente.*/

export function DocStock() {
  return applyDecorators(ApiTags('Stock'));
}

export function DocCrearStock() {
  return applyDecorators(
    ApiOperation({
      summary: 'Registrar un talle para un modelo de zapato (inicializado con stock 0)',
      description:
        'Abre el registro de un nuevo talle en inventario para un modelo de zapato. El talle se inicializa obligatoriamente con stock_actual en 0; cualquier ingreso físico posterior debe registrarse a través del módulo de Movimientos.',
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

