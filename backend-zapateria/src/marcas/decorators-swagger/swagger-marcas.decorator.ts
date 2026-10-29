import { applyDecorators } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBadRequestResponse,
} from '@nestjs/swagger';

/* Documentación que usa la clase controller de marcas para que swagger se pueda visualizar correctamente.*/
export function DocMarcas() {
  return applyDecorators(ApiTags('Marcas'));
}


export function DocCrearMarca() {
  return applyDecorators(
    ApiOperation({ summary: 'Registrar una nueva marca' }),
    ApiResponse({ status: 201, description: 'Marca creada con éxito' }),
    ApiResponse({ status: 409, description: 'El nombre de la marca ya existe' }),
  );
}


export function DocListarMarcas() {
  return applyDecorators(
    ApiOperation({ summary: 'Listar todas las marcas con paginación' }),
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
    ApiResponse({ status: 200, description: 'Listado paginado de marcas' }),
    ApiBadRequestResponse({
      description:
        'Parámetros de consulta inválidos o límite mayor a 100',
    }),
  );
}


export function DocObtenerMarca() {
  return applyDecorators(
    ApiOperation({ summary: 'Obtener una marca por su ID' }),
    ApiResponse({ status: 200, description: 'Marca encontrada' }),
    ApiResponse({ status: 404, description: 'Marca no encontrada' }),
  );
}


export function DocActualizarMarca() {
  return applyDecorators(
    ApiOperation({ summary: 'Actualizar el nombre de una marca' }),
    ApiResponse({ status: 200, description: 'Marca actualizada con éxito' }),
    ApiResponse({ status: 404, description: 'Marca no encontrada' }),
    ApiResponse({ status: 409, description: 'El nombre nuevo ya está en uso' }),
  );
}


export function DocEliminarMarca() {
  return applyDecorators(
    ApiOperation({ summary: 'Eliminar una marca (Hard Delete)' }),
    ApiResponse({ status: 200, description: 'Marca eliminada con éxito' }),
    ApiResponse({ status: 404, description: 'Marca no encontrada' }),
    ApiResponse({
      status: 409,
      description: 'No se puede eliminar porque tiene zapatos asociados',
    }),
  );
}


export function DocInactivarZapatos() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Inactivar todos los zapatos asociados a esta marca (marca_Activa: false)',
    }),
    ApiResponse({
      status: 200,
      description: 'Zapatos inactivados exitosamente',
    }),
    ApiResponse({ status: 404, description: 'Marca no encontrada' }),
  );
}


export function DocActivarZapatos() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Reactivar todos los zapatos asociados a esta marca (marca_Activa: true)',
    }),
    ApiResponse({ status: 200, description: 'Zapatos reactivados exitosamente' }),
    ApiResponse({ status: 404, description: 'Marca no encontrada' }),
  );
}

