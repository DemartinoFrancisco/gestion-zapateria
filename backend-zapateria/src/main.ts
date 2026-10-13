import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ── CORS ────────────────────────────────────────────────────────────────────
  // Permite que el frontend (React/Vue/etc.) haga peticiones a este backend.
  // En producción, reemplazá FRONTEND_URL en el .env con la URL real del frontend.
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
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document); // La URL será /api

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();