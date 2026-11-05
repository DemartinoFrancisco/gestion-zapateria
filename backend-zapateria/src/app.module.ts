import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { ZapatosModule } from './zapatos/zapatos.module.js';
import { StockModule } from './stock/stock.module.js';
import { MovimientosModule } from './movimientos/movimientos.module.js';
import { MarcasModule } from './marcas/marcas.module.js';
import { CategoriasModule } from './categorias/categorias.module.js';

@Module({
  imports: [
    // Lee el archivo .env y carga todas las variables en process.env
    // antes de que cualquier otro módulo o servicio se inicialice.
    // isGlobal: true → no hace falta importarlo en cada módulo hijo.
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    ZapatosModule,
    StockModule,
    MovimientosModule,
    MarcasModule,
    CategoriasModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
