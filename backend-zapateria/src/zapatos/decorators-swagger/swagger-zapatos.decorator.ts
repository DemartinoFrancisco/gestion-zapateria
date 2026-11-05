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
  ApiBearerAuth,
} from '@nestjs/swagger';

/* Documentación que usa la clase controller de zapatos para que swagger se pueda visualizar correctamente.*/


export function DocZapatos() {
  return applyDecorators(ApiTags('Zapatos'), ApiBearerAuth());
}


export function DocCrearZapato() {
  return applyDecorators(
    ApiOperation({ summary: 'Registrar un nuevo modelo de zapato' }),
    ApiCreatedResponse({ description: 'Modelo de zapato creado con éxito' }),
    ApiBadRequestResponse({
      description: 'Datos de entrada inválidos, o la marca/categoría seleccionada se encuentra inactiva',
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
      summary: 'Listar zapatos con filtros y paginación',
    }),
    ApiQuery({
      name: 'id_marca',
      required: false,
      type: Number,
      description: 'Filtrar por ID exacto de marca. Ej: 1',
    }),
    ApiQuery({
      name: 'id_categoria',
      required: false,
      type: Number,
      description: 'Filtrar por ID exacto de categoría. Ej: 2',
    }),
    ApiQuery({
      name: 'search',
      required: false,
      type: String,
      description: 'Filtrar por nombre parcial del modelo. Ej: air',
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
        'Parámetros de consulta inválidos o límite mayor a 100',
    }),
  );
}


export function DocObtenerZapato() {
  return applyDecorators(
    ApiOperation({ summary: 'Obtener un modelo de zapato activo por su ID' }),
    ApiParam({
      name: 'id',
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


export function DocInactivarZapato() {
  return applyDecorators(
    ApiOperation({
      summary: 'Inactivar un modelo de zapato (activo: false)',
    }),
    ApiParam({
      name: 'id',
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

export function DocEliminarZapato() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Eliminar físicamente un modelo de zapato (solo para corregir errores de carga: el modelo no debe tener talles)',
    }),
    ApiParam({
      name: 'id',
      type: Number,
    }),
    ApiOkResponse({ description: 'Modelo de zapato eliminado de la base de datos' }),
    ApiNotFoundResponse({
      description: 'El zapato especificado no fue encontrado',
    }),
    ApiConflictResponse({
      description:
        'El modelo tiene talles registrados en el inventario: debe inactivarse con PATCH /zapatos/:id/inactivar',
    }),
    ApiBadRequestResponse({
      description: 'El ID ingresado debe ser un número entero',
    }),
  );
}

export function DocActivarZapato() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reactivar un modelo de zapato (activo: true)',
    }),
    ApiParam({
      name: 'id',
      type: Number,
    }),
    ApiOkResponse({ description: 'Modelo de zapato reactivado con éxito' }),
    ApiNotFoundResponse({
      description: 'El zapato especificado no fue encontrado',
    }),
    ApiBadRequestResponse({
      description:
        'El ID ingresado debe ser un número entero, o la marca/categoría del zapato se encuentra inactiva',
    }),
  );
}


