import { describe, it, expect, beforeEach, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { hashPassword, signJwt } from './utils/crypto.util.js';

describe('AuthService (Unit Tests)', () => {
  let service: AuthService;
  let mockPrisma: {
    usuarios: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'test_secret_key';
    mockPrisma = {
      usuarios: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
    };
    service = new AuthService(mockPrisma as any);
  });

  it('debería iniciar sesión exitosamente con credenciales válidas y retornar un JWT de 12hs', async () => {
    const passwordHash = hashPassword('Clave123');
    mockPrisma.usuarios.findUnique.mockResolvedValue({
      id_usuario: 1,
      username: 'UserTest',
      nombre: 'Usuario Test',
      password_hash: passwordHash,
      activo: true,
    });

    const result = await service.login({
      username: 'UserTest',
      password: 'Clave123',
    });

    expect(result.access_token).toBeTypeOf('string');
    expect(result.expires_in).toBe(12 * 60 * 60);
    expect(result.usuario).toEqual({
      id_usuario: 1,
      username: 'UserTest',
      nombre: 'Usuario Test',
    });

    const decoded = service.validateToken(result.access_token);
    expect(decoded).toEqual({
      id_usuario: 1,
      username: 'UserTest',
      nombre: 'Usuario Test',
    });
  });

  it('debería ser case-sensitive en el username (rechazar "usertest" si el usuario es "UserTest")', async () => {
    const passwordHash = hashPassword('Clave123');
    mockPrisma.usuarios.findUnique.mockResolvedValue({
      id_usuario: 1,
      username: 'UserTest',
      nombre: 'Usuario Test',
      password_hash: passwordHash,
      activo: true,
    });
    mockPrisma.usuarios.findMany.mockResolvedValue([
      { password_hash: passwordHash },
    ]);

    await expect(
      service.login({ username: 'usertest', password: 'Clave123' }),
    ).rejects.toThrow('Usuario incorrecto');
  });

  it('debería lanzar "Usuario y contraseña incorrectos" si ni el usuario ni la contraseña coinciden', async () => {
    mockPrisma.usuarios.findUnique.mockResolvedValue(null);
    mockPrisma.usuarios.findMany.mockResolvedValue([
      { password_hash: hashPassword('Clave123') },
    ]);

    await expect(
      service.login({ username: 'OtroUser', password: 'Mal123' }),
    ).rejects.toThrow('Usuario y contraseña incorrectos');
  });

  it('debería lanzar "Usuario incorrecto" si el usuario no existe pero la contraseña es válida', async () => {
    mockPrisma.usuarios.findUnique.mockResolvedValue(null);
    mockPrisma.usuarios.findMany.mockResolvedValue([
      { password_hash: hashPassword('Clave123') },
    ]);

    await expect(
      service.login({ username: 'OtroUser', password: 'Clave123' }),
    ).rejects.toThrow('Usuario incorrecto');
  });

  it('debería lanzar "Contraseña incorrecta" si el usuario existe pero la contraseña falla (incluyendo diferencia de mayúsculas)', async () => {
    mockPrisma.usuarios.findUnique.mockResolvedValue({
      id_usuario: 1,
      username: 'UserTest',
      nombre: 'Usuario Test',
      password_hash: hashPassword('Clave123'),
      activo: true,
    });

    await expect(
      service.login({ username: 'UserTest', password: 'clave123' }),
    ).rejects.toThrow('Contraseña incorrecta');
  });

  it('debería lanzar UnauthorizedException si el usuario está inactivo', async () => {
    mockPrisma.usuarios.findUnique.mockResolvedValue({
      id_usuario: 1,
      username: 'UserTest',
      nombre: 'Usuario Test',
      password_hash: hashPassword('Clave123'),
      activo: false,
    });

    await expect(
      service.login({ username: 'UserTest', password: 'Clave123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('debería rechazar tokens adulterados o expirados en validateToken', () => {
    expect(() => service.validateToken('token.invalido.aqui')).toThrow(
      UnauthorizedException,
    );

    const expiredToken = signJwt(
      { sub: 1, username: 'UserTest', nombre: 'Usuario Test' },
      'test_secret_key',
      -10,
    );
    expect(() => service.validateToken(expiredToken)).toThrow(
      UnauthorizedException,
    );
  });

  it('debería retornar el perfil del usuario activo en getProfile y fallar si no existe', async () => {
    mockPrisma.usuarios.findUnique.mockResolvedValueOnce({
      id_usuario: 1,
      username: 'UserTest',
      nombre: 'Usuario Test',
      activo: true,
      fecha_creacion: new Date(),
    });

    const profile = await service.getProfile(1);
    expect(profile.username).toBe('UserTest');

    mockPrisma.usuarios.findUnique.mockResolvedValueOnce(null);
    await expect(service.getProfile(999)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
