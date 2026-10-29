import { Test, TestingModule } from '@nestjs/testing';
import { ZapatosController } from './zapatos.controller.js';
import { ZapatosService } from './zapatos.service.js';

describe('ZapatosController', () => {
  let controller: ZapatosController;
  let service: ZapatosService;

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
            activar: vi.fn(),
            remove: vi.fn(),
            ajustarPrecios: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<ZapatosController>(ZapatosController);
    service = module.get<ZapatosService>(ZapatosService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('debería llamar a service.activar con el ID correspondiente', async () => {
    const id = 10;
    const mockResultado = { id_modelo: id, nombre_modelo: 'Air Max', activo: true };
    const spy = vi.spyOn(service, 'activar').mockResolvedValue(mockResultado as any);

    const resultado = await controller.activar(id);

    expect(spy).toHaveBeenCalledWith(id);
    expect(resultado).toEqual(mockResultado);
  });

  it('debería llamar a service.remove al ejecutar inactivar con el ID correspondiente', async () => {
    const id = 10;
    const mockResultado = { id_modelo: id, nombre_modelo: 'Air Max', activo: false };
    const spy = vi.spyOn(service, 'remove').mockResolvedValue(mockResultado as any);

    const resultado = await controller.inactivar(id);

    expect(spy).toHaveBeenCalledWith(id);
    expect(resultado).toEqual(mockResultado);
  });
});
