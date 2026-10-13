import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MovimientosController } from './movimientos.controller.js';
import { MovimientosService } from './movimientos.service.js';

describe('MovimientosController', () => {
  let controller: MovimientosController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MovimientosController],
      providers: [
        {
          provide: MovimientosService,
          useValue: {
            create: vi.fn(),
            findAll: vi.fn(),
            findOne: vi.fn(),
            findByInventario: vi.fn(),
            findByModelo: vi.fn(),
            findByMarca: vi.fn(),
            findByCategoria: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<MovimientosController>(MovimientosController);
  });

  it('debería estar definido el controlador', () => {
    expect(controller).toBeDefined();
  });
});
