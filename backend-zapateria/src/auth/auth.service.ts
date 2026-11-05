import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { signJwt, verifyJwt, verifyPassword } from './utils/crypto.util.js';

export const SESSION_DURATION_SECONDS = 12 * 60 * 60; // 12 horas

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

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
    const usuario = await this.prisma.usuarios.findUnique({
      where: { username: loginDto.username },
    });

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
