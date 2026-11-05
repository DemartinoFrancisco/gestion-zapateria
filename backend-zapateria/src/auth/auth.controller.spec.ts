import { describe, it, expect, beforeEach, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

describe('AuthController & JwtAuthGuard (Unit Tests)', () => {
  let controller: AuthController;
  let mockAuthService: {
    login: ReturnType<typeof vi.fn>;
    getProfile: ReturnType<typeof vi.fn>;
    validateToken: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockAuthService = {
      login: vi.fn(),
      getProfile: vi.fn(),
      validateToken: vi.fn(),
    };
    controller = new AuthController(mockAuthService as any);
  });

  it('debería delegar login al AuthService', async () => {
    const expected = {
      access_token: 'jwt-token',
      expires_in: 43200,
      usuario: { id_usuario: 1, username: 'usuario_test', nombre: 'Usuario Test' },
    };
    mockAuthService.login.mockResolvedValue(expected);

    const res = await controller.login({
      username: 'usuario_test',
      password: 'clave_prueba_123',
    });
    expect(res).toEqual(expected);
    expect(mockAuthService.login).toHaveBeenCalledWith({
      username: 'usuario_test',
      password: 'clave_prueba_123',
    });
  });

  it('debería delegar getProfile al AuthService con el id_usuario del request', async () => {
    const expected = {
      id_usuario: 1,
      username: 'usuario_test',
      nombre: 'Usuario Test',
      activo: true,
    };
    mockAuthService.getProfile.mockResolvedValue(expected);

    const res = await controller.getProfile({
      user: { id_usuario: 1, username: 'usuario_test', nombre: 'Usuario Test' },
    });
    expect(res).toEqual(expected);
    expect(mockAuthService.getProfile).toHaveBeenCalledWith(1);
  });

  it('JwtAuthGuard debería permitir rutas públicas y validar Bearer token en rutas protegidas', () => {
    const getAllAndOverride = vi.fn();
    const reflector = {
      getAllAndOverride,
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(reflector, mockAuthService as any);

    const mockContext = (authHeader?: string) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({
            headers: authHeader ? { authorization: authHeader } : {},
          }),
        }),
      }) as any;

    // 1. Ruta pública
    getAllAndOverride.mockReturnValueOnce(true);
    expect(guard.canActivate(mockContext())).toBe(true);

    // 2. Ruta protegida sin header Authorization
    getAllAndOverride.mockReturnValue(false);
    expect(() => guard.canActivate(mockContext())).toThrow(
      UnauthorizedException,
    );

    // 3. Ruta protegida con Bearer token válido
    mockAuthService.validateToken.mockReturnValueOnce({
      id_usuario: 1,
      username: 'usuario_test',
      nombre: 'Usuario Test',
    });
    expect(guard.canActivate(mockContext('Bearer valid.jwt.token'))).toBe(true);
    expect(mockAuthService.validateToken).toHaveBeenCalledWith('valid.jwt.token');
  });
});
