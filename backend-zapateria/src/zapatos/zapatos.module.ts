import { Module } from '@nestjs/common';
import { ZapatosService } from './zapatos.service.js';
import { ZapatosController } from './zapatos.controller.js';

@Module({
  controllers: [ZapatosController],
  providers: [ZapatosService],
  exports: [ZapatosService],
})
export class ZapatosModule {}
