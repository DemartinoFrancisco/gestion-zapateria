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

/* Documentación que usa la clase controller de categorías para que swagger se pueda visualizar correctamente.*/


export function DocCategorias() {
  return applyDecorators(ApiTags('Categorias'), ApiBearerAuth());
}

export function DocCrearCategoria() {
  return applyDecorators(
    ApiOperation({ summary: 'Registrar una nueva categoría' }),
    ApiResponse({ status: 201, description: 'Categoría creada con éxito' }),
    ApiResponse({ status: 409, description: 'El nombre de la categoría ya existe' }),
  );
}

export function DocListarCategorias() {
  return applyDecorators(
    ApiOperation({ summary: 'Listar todas las categorías con paginación' }),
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
    ApiQuery({
      name: 'search',
      required: false,
      description: 'Filtrar categorías por nombre parcial o ID exacto',
      type: String,
    }),
    ApiQuery({
      name: 'activa',
      required: false,
      description: 'Filtrar por estado activa (true = activas | false = inactivas | omitido = todas)',
      type: Boolean,
    }),
    ApiResponse({ status: 200, description: 'Listado paginado de categorías' }),
    ApiBadRequestResponse({
      description:
        'Parámetros de consulta inválidos o límite mayor a 100',
    }),
  );
}

export function DocObtenerCategoria() {
  return applyDecorators(
    ApiOperation({ summary: 'Obtener una categoría por su ID' }),
    ApiParam({ name: 'id', type: Number }),
    ApiResponse({ status: 200, description: 'Categoría encontrada' }),
    ApiResponse({ status: 404, description: 'Categoría no encontrada' }),
  );
}

export function DocActualizarCategoria() {
  return applyDecorators(
    ApiOperation({ summary: 'Actualizar el nombre de una categoría' }),
    ApiParam({ name: 'id', type: Number }),
    ApiResponse({ status: 200, description: 'Categoría actualizada con éxito' }),
    ApiResponse({ status: 404, description: 'Categoría no encontrada' }),
    ApiResponse({ status: 409, description: 'El nombre nuevo ya está en uso' }),
  );
}

export function DocEliminarCategoria() {
  return applyDecorators(
    ApiOperation({ summary: 'Eliminar una categoría (Hard Delete)' }),
    ApiParam({ name: 'id', type: Number }),
    ApiResponse({ status: 200, description: 'Categoría eliminada con éxito' }),
    ApiResponse({ status: 404, description: 'Categoría no encontrada' }),
    ApiResponse({
      status: 409,
      description: 'No se puede borrar porque tiene zapatos asociados',
    }),
  );
}

export function DocInactivarZapatos() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Inactivar todos los zapatos asociados a esta categoría (categoria_activa: false)',
    }),
    ApiParam({ name: 'id', type: Number }),
    ApiResponse({
      status: 200,
      description: 'Zapatos inactivados exitosamente',
    }),
    ApiResponse({ status: 404, description: 'Categoría no encontrada' }),
  );
}

export function DocActivarZapatos() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Reactivar todos los zapatos asociados a esta categoría (categoria_activa: true)',
    }),
    ApiParam({ name: 'id', type: Number }),
    ApiResponse({
      status: 200,
      description: 'Zapatos reactivados exitosamente',
    }),
    ApiResponse({ status: 404, description: 'Categoría no encontrada' }),
  );
}

