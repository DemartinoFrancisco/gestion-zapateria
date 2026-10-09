import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor() {
    // Creamos el adaptador con las credenciales de tu Docker
    const adapter = new PrismaMariaDb({
      host: 'localhost',
      port: 3306,
      user: 'root',
      password: 'root',
      database: 'zapateria',
      allowPublicKeyRetrieval: true, // Habilita la negociación de clave pública RSA con MySQL 8
    });

    // Le pasamos el adaptador a Prisma
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }
}