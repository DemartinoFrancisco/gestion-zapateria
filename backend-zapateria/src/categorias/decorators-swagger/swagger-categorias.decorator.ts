import { applyDecorators } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

/* Documentación que usa la clase controller de categorías para que swagger se pueda visualizar correctamente.*/


export function DocCategorias() {
  return applyDecorators(ApiTags('Categorias'));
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
    ApiOperation({ summary: 'Obtener todas las categorías' }),
    ApiResponse({ status: 200, description: 'Listado completo de categorías' }),
  );
}

export function DocObtenerCategoria() {
  return applyDecorators(
    ApiOperation({ summary: 'Buscar una categoría por su ID' }),
    ApiResponse({ status: 200, description: 'Categoría encontrada' }),
    ApiResponse({ status: 404, description: 'Categoría no encontrada' }),
  );
}

export function DocActualizarCategoria() {
  return applyDecorators(
    ApiOperation({ summary: 'Actualizar el nombre de una categoría' }),
    ApiResponse({ status: 200, description: 'Categoría actualizada con éxito' }),
    ApiResponse({ status: 404, description: 'Categoría no encontrada' }),
    ApiResponse({ status: 409, description: 'El nombre nuevo ya está en uso' }),
  );
}

export function DocEliminarCategoria() {
  return applyDecorators(
    ApiOperation({ summary: 'Eliminar una categoría (Hard Delete)' }),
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
        'Inactivar (baja lógica) todos los zapatos asociados a esta categoría',
    }),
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
        'Activar (reactivación masiva) de todos los zapatos asociados a esta categoría',
    }),
    ApiResponse({
      status: 200,
      description: 'Zapatos reactivados exitosamente',
    }),
    ApiResponse({ status: 404, description: 'Categoría no encontrada' }),
  );
}

