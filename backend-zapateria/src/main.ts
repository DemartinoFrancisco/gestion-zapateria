import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Guardia de seguridad global
  // transform: true → activa los @Transform y @Type del DTO (convierte strings a boolean/number)
  // whitelist: true → descarta cualquier campo que no esté definido en el DTO
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

  // Configuración de Swagger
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