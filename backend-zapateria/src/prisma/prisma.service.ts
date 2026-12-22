import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    // Leemos las credenciales desde variables de entorno (.env) y fallamos rápido, ya que
    // si falta alguna variable crítica, asi evita conectarse por accidente con credenciales por defecto).
    const host = process.env.DB_HOST?.trim();
    const user = process.env.DB_USER?.trim();
    const database = process.env.DB_NAME?.trim();

    if (!host || !user || !database) {
      throw new Error(
        'Faltan variables de entorno críticas de base de datos (DB_HOST, DB_USER, DB_NAME). Verificá tu archivo .env.',
      );
    }

    const useSsl = process.env.DB_SSL?.trim().toLowerCase() === 'true';

    const adapter = new PrismaMariaDb({
      host,
      port: Number(process.env.DB_PORT ?? 3306),
      user,
      password: process.env.DB_PASSWORD ?? '',
      database,
      allowPublicKeyRetrieval: true, // Habilita la negociación de clave pública RSA con MySQL 8
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });

    // Le pasamos el adaptador a Prisma
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  // Cierra la conexión limpiamente cuando NestJS apaga el servidor
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
