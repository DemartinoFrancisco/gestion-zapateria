import { applyDecorators } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

export function DocAuth() {
  return applyDecorators(ApiTags('Auth'));
}

export function DocLogin() {
  return applyDecorators(
    ApiOperation({ summary: 'Iniciar sesión y obtener token JWT (duración: 12 horas)' }),
    ApiResponse({ status: 200, description: 'Inicio de sesión exitoso' }),
    ApiResponse({ status: 400, description: 'Datos de entrada inválidos' }),
    ApiResponse({ status: 401, description: 'Credenciales inválidas o usuario inactivo' }),
  );
}

export function DocPerfil() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Obtener datos del usuario autenticado actual' }),
    ApiResponse({ status: 200, description: 'Perfil del usuario autenticado' }),
    ApiResponse({ status: 401, description: 'Token no proporcionado, inválido o expirado' }),
  );
}

