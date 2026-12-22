import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ── CORS ────────────────────────────────────────────────────────────────────
  // Permite que el frontend (React/Vue/etc.) haga peticiones a este backend.
  // En producción, reemplazá FRONTEND_URL en el .env con la URL real del frontend
  // (con esto el backend le dice explicitamente al navegador que conoce al front, y le permite hacerle peticiones).
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // ── Validación global ────────────────────────────────────────────────────────
  // transform: true → activa los @Transform y @Type del DTO (convierte strings a boolean/number)
  // whitelist: true → descarta cualquier campo que no esté definido en el DTO
  // forbidNonWhitelisted: true → devuelve 400 si llegan campos desconocidos (en vez de ignorarlos silenciosamente)
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }));

  // ── Swagger ──────────────────────────────────────────────────────────────────
  const config = new DocumentBuilder()
    .setTitle('API Zapatería')
    .setDescription('Sistema de gestión de inventario para zapatería')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Auth')
    .addTag('Zapatos')
    .addTag('Stock')
    .addTag('Movimientos')
    .addTag('Marcas')
    .addTag('Categorias')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: {
      tagsSorter: (a: any, b: any) => {
        const order = ['Auth', 'Zapatos', 'Stock', 'Movimientos', 'Marcas', 'Categorias'];
        const nameA = typeof a === 'string' ? a : (a && a.get ? a.get('name') : a && a.name ? a.name : String(a));
        const nameB = typeof b === 'string' ? b : (b && b.get ? b.get('name') : b && b.name ? b.name : String(b));
        let indexA = order.indexOf(nameA);
        let indexB = order.indexOf(nameB);
        if (indexA === -1) indexA = 99;
        if (indexB === -1) indexB = 99;
        if (indexA !== indexB) {
          return indexA - indexB;
        }
        return nameA.localeCompare(nameB);
      },
      operationsSorter: (a: any, b: any) => {
        const order: Record<string, number> = {
          post: 1,
          get: 2,
          patch: 3,
          delete: 4,
        };
        const methodA = String(a.get ? a.get('method') : a.method || '').toLowerCase();
        const methodB = String(b.get ? b.get('method') : b.method || '').toLowerCase();
        const weightA = order[methodA] ?? 99;
        const weightB = order[methodB] ?? 99;
        if (weightA !== weightB) {
          return weightA - weightB;
        }
        return 0;
      },
    },
  }); // La URL será /api

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
await bootstrap();
