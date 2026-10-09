import { Test, TestingModule } from '@nestjs/testing';
import { ZapatosController } from './zapatos.controller.js';
import { ZapatosService } from './zapatos.service.js';

describe('ZapatosController', () => {
  let controller: ZapatosController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ZapatosController],
      providers: [
        {
          provide: ZapatosService,
          useValue: {
            create: vi.fn(),
            findAll: vi.fn(),
            findOne: vi.fn(),
            update: vi.fn(),
            remove: vi.fn(),
            ajustarPrecios: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<ZapatosController>(ZapatosController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
