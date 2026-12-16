import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from './utils/crypto.util.js';

export const SESSION_DURATION_SECONDS = 12 * 60 * 60; // 12 horas
export const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{1,10}$/;

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (typeof (this.prisma as any)?.$executeRawUnsafe !== 'function') {
      return;
    }

    const username = process.env.INITIAL_ADMIN_USER?.trim();
    const rawPassword = process.env.INITIAL_ADMIN_PASSWORD;

    if (!username || !rawPassword) {
      return;
    }

    if (username.length > 10 || !PASSWORD_POLICY_REGEX.test(rawPassword)) {
      console.warn(
        'Advertencia: INITIAL_ADMIN_USER o INITIAL_ADMIN_PASSWORD en .env no cumplen la política de formato (máx. 10 caracteres, contraseña con mayúscula, minúscula y número).',
      );
      return;
    }

    const nombre = process.env.INITIAL_ADMIN_NAME?.trim() || username;

    try {
      await this.prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS usuarios (
          id_usuario INT AUTO_INCREMENT PRIMARY KEY,
          username VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
          password_hash VARCHAR(255) NOT NULL,
          nombre VARCHAR(100) NOT NULL,
          activo BOOLEAN NOT NULL DEFAULT TRUE,
          fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);

      const password_hash = hashPassword(rawPassword);

      await this.prisma.usuarios.upsert({
        where: { username },
        update: {
          password_hash,
          nombre,
          activo: true,
        },
        create: {
          username,
          password_hash,
          nombre,
          activo: true,
        },
      });
    } catch (error) {
      console.warn('No se pudo sincronizar el usuario inicial desde .env:', error);
    }
  }

  private getJwtSecret(): string {
    const secret = process.env.JWT_SECRET?.trim();
    if (!secret) {
      throw new Error(
        'Falta la variable de entorno crítica JWT_SECRET. Verificá tu archivo .env.',
      );
    }
    return secret;
  }

  async login(loginDto: LoginDto) {
    const candidato = await this.prisma.usuarios.findUnique({
      where: { username: loginDto.username },
    });

    // Comparación estricta case-sensitive sobre el nombre de usuario
    const usuario =
      candidato && candidato.username === loginDto.username ? candidato : null;

    if (!usuario) {
      const usuariosActivos = await this.prisma.usuarios.findMany({
        where: { activo: true },
        select: { password_hash: true },
      });

      const passwordCoincide = usuariosActivos.some((u) =>
        verifyPassword(loginDto.password, u.password_hash),
      );

      if (passwordCoincide) {
        throw new UnauthorizedException('Usuario incorrecto');
      }

      throw new UnauthorizedException('Usuario y contraseña incorrectos');
    }

    if (!verifyPassword(loginDto.password, usuario.password_hash)) {
      throw new UnauthorizedException('Contraseña incorrecta');
    }

    if (!usuario.activo) {
      throw new UnauthorizedException('El usuario se encuentra inactivo');
    }

    const access_token = signJwt(
      {
        sub: usuario.id_usuario,
        username: usuario.username,
        nombre: usuario.nombre,
      },
      this.getJwtSecret(),
      SESSION_DURATION_SECONDS,
    );

    return {
      access_token,
      expires_in: SESSION_DURATION_SECONDS,
      usuario: {
        id_usuario: usuario.id_usuario,
        username: usuario.username,
        nombre: usuario.nombre,
      },
    };
  }

  validateToken(token: string) {
    try {
      const payload = verifyJwt(token, this.getJwtSecret());
      return {
        id_usuario: payload.sub,
        username: payload.username,
        nombre: payload.nombre,
      };
    } catch {
      throw new UnauthorizedException(
        'Sesión inválida o expirada. Por favor iniciá sesión nuevamente.',
      );
    }
  }

  async getProfile(id_usuario: number) {
    const usuario = await this.prisma.usuarios.findUnique({
      where: { id_usuario },
      select: {
        id_usuario: true,
        username: true,
        nombre: true,
        activo: true,
        fecha_creacion: true,
      },
    });

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('Usuario no encontrado o inactivo');
    }

    return usuario;
  }
}
