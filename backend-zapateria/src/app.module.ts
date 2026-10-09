import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ZapatosModule } from './zapatos/zapatos.module.js';
import { MarcasModule } from './marcas/marcas.module.js';

@Module({
  imports: [PrismaModule, ZapatosModule, MarcasModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
