import { applyDecorators } from '@nestjs/common';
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

/* Documentación que usa la clase controller de zapatos para que swagger se pueda visualizar correctamente.*/


export function DocZapatos() {
  return applyDecorators(ApiTags('Zapatos'));
}


export function DocCrearZapato() {
  return applyDecorators(
    ApiOperation({ summary: 'Registrar un nuevo modelo de zapato' }),
    ApiCreatedResponse({ description: 'Modelo de zapato creado con éxito' }),
    ApiBadRequestResponse({
      description: 'Datos de entrada inválidos o incompletos',
    }),
    ApiConflictResponse({
      description:
        'Ya existe un modelo con ese nombre para la marca especificada',
    }),
  );
}


export function DocAjustarPrecios() {
  return applyDecorators(
    ApiOperation({ summary: 'Ajuste masivo de precios por porcentaje' }),
    ApiOkResponse({
      description: 'Precios ajustados con éxito o sin registros afectados',
    }),
    ApiBadRequestResponse({
      description:
        'Porcentaje fuera de rango (-99 a 1000) o filtros inválidos',
    }),
  );
}


export function DocListarZapatos() {
  return applyDecorators(
    ApiOperation({
      summary: 'Listar zapatos con filtros opcionales y paginación',
    }),
    ApiQuery({
      name: 'marca',
      required: false,
      description:
        'Filtrar por nombre de marca (coincidencia parcial). Ej: nike',
    }),
    ApiQuery({
      name: 'categoria',
      required: false,
      description:
        'Filtrar por nombre de categoría (coincidencia parcial). Ej: running',
    }),
    ApiQuery({
      name: 'activo',
      required: false,
      description: 'true = activos | false = inactivos | omitido = todos',
    }),
    ApiQuery({
      name: 'precioMin',
      required: false,
      description: 'Precio mínimo inclusive. Ej: 50000',
    }),
    ApiQuery({
      name: 'precioMax',
      required: false,
      description: 'Precio máximo inclusive. Ej: 100000',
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
    ApiOkResponse({ description: 'Listado de zapatos obtenido con éxito' }),
    ApiBadRequestResponse({
      description:
        'Parámetros de consulta (query params) inválidos o límite mayor a 100',
    }),
  );
}


export function DocObtenerZapato() {
  return applyDecorators(
    ApiOperation({ summary: 'Buscar un modelo de zapato activo por su ID' }),
    ApiParam({
      name: 'id',
      description: 'ID único del modelo de zapato',
      type: Number,
    }),
    ApiOkResponse({ description: 'Modelo de zapato encontrado' }),
    ApiNotFoundResponse({
      description: 'El zapato no fue encontrado o está inactivo',
    }),
    ApiBadRequestResponse({
      description: 'El ID ingresado debe ser un número entero',
    }),
  );
}


export function DocActualizarZapato() {
  return applyDecorators(
    ApiOperation({ summary: 'Actualizar un modelo de zapato existente' }),
    ApiParam({
      name: 'id',
      description: 'ID único del modelo de zapato',
      type: Number,
    }),
    ApiOkResponse({ description: 'Modelo de zapato actualizado con éxito' }),
    ApiNotFoundResponse({
      description: 'El zapato especificado no fue encontrado',
    }),
    ApiBadRequestResponse({
      description: 'Datos de actualización inválidos o ID no numérico',
    }),
    ApiConflictResponse({
      description: 'El nuevo nombre ya existe para esa marca',
    }),
  );
}


export function DocEliminarZapato() {
  return applyDecorators(
    ApiOperation({
      summary: 'Eliminar lógicamente un modelo de zapato (activo: false)',
    }),
    ApiParam({
      name: 'id',
      description: 'ID único del modelo de zapato',
      type: Number,
    }),
    ApiOkResponse({ description: 'Modelo de zapato dado de baja con éxito' }),
    ApiNotFoundResponse({
      description:
        'El zapato especificado no fue encontrado o ya está inactivo',
    }),
    ApiBadRequestResponse({
      description: 'El ID ingresado debe ser un número entero',
    }),
  );
}

export function DocActivarZapato() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reactivar un modelo de zapato inactivo (activo: true)',
    }),
    ApiParam({
      name: 'id',
      description: 'ID único del modelo de zapato a reactivar',
      type: Number,
    }),
    ApiOkResponse({ description: 'Modelo de zapato reactivado con éxito' }),
    ApiNotFoundResponse({
      description: 'El zapato especificado no fue encontrado',
    }),
    ApiBadRequestResponse({
      description: 'El ID ingresado debe ser un número entero',
    }),
  );
}


