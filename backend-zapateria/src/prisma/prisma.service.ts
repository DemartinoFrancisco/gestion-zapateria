import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    // Leemos las credenciales desde variables de entorno (.env)
    // Nunca deben estar escritas directamente en el código fuente
    const adapter = new PrismaMariaDb({
      host:     process.env.DB_HOST     ?? 'localhost',
      port:     Number(process.env.DB_PORT ?? 3306),
      user:     process.env.DB_USER     ?? 'root',
      password: process.env.DB_PASSWORD ?? '',
      database: process.env.DB_NAME     ?? 'zapateria',
      allowPublicKeyRetrieval: true, // Habilita la negociación de clave pública RSA con MySQL 8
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