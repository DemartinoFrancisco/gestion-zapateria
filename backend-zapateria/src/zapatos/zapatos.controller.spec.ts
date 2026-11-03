import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ZapatosController } from './zapatos.controller.js';
import { ZapatosService } from './zapatos.service.js';

describe('ZapatosController (Unit Tests)', () => {
  let controller: ZapatosController;

  const mockZapatosService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
    activar: vi.fn(),
    inactivar: vi.fn(),
    eliminar: vi.fn(),
    ajustarPrecios: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ZapatosController],
      providers: [
        {
          provide: ZapatosService,
          useValue: mockZapatosService,
        },
      ],
    }).compile();

    controller = module.get<ZapatosController>(ZapatosController);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('debería estar definido el controlador', () => {
    expect(controller).toBeDefined();
  });

  it('debería invocar a service.create con el DTO recibido y devolver el zapato creado', async () => {
    const dto = {
      nombre_modelo: 'Air Force 1',
      id_marca: 1,
      id_categoria: 2,
      precio_lista: 85000,
    };
    const zapatoCreado = { id_modelo: 1, ...dto, activo: true };
    mockZapatosService.create.mockResolvedValue(zapatoCreado);

    const resultado = await controller.create(dto as any);

    expect(resultado).toEqual(zapatoCreado);
    expect(mockZapatosService.create).toHaveBeenCalledWith(dto);
  });

  it('debería invocar a service.findAll con los filtros de búsqueda', async () => {
    const filtros = { marca: 'Nike', page: 1, limit: 10 };
    const respuestaEsperada = {
      data: [{ id_modelo: 1, nombre_modelo: 'Air Force 1' }],
      meta: { total: 1, page: 1, lastPage: 1 },
    };
    mockZapatosService.findAll.mockResolvedValue(respuestaEsperada);

    const resultado = await controller.findAll(filtros as any);

    expect(resultado).toEqual(respuestaEsperada);
    expect(mockZapatosService.findAll).toHaveBeenCalledWith(filtros);
  });

  it('debería invocar a service.findOne con el ID numérico', async () => {
    const id = 5;
    const zapato = { id_modelo: id, nombre_modelo: 'Pegasus', activo: true };
    mockZapatosService.findOne.mockResolvedValue(zapato);

    const resultado = await controller.findOne(id);

    expect(resultado).toEqual(zapato);
    expect(mockZapatosService.findOne).toHaveBeenCalledWith(id);
  });

  it('debería invocar a service.update con el ID y DTO correspondientes', async () => {
    const id = 5;
    const dto = { precio_lista: 90000 };
    const zapatoActualizado = { id_modelo: id, nombre_modelo: 'Pegasus', precio_lista: 90000 };
    mockZapatosService.update.mockResolvedValue(zapatoActualizado);

    const resultado = await controller.update(id, dto as any);

    expect(resultado).toEqual(zapatoActualizado);
    expect(mockZapatosService.update).toHaveBeenCalledWith(id, dto);
  });

  it('debería invocar a service.ajustarPrecios con el DTO de ajuste', async () => {
    const dto = { porcentaje: 15, id_marca: 1, marca: 'Nike' };
    const respuestaAjuste = {
      message: 'Precios ajustados con éxito (+15%)',
      zapatosModificados: 3,
    };
    mockZapatosService.ajustarPrecios.mockResolvedValue(respuestaAjuste);

    const resultado = await controller.ajustarPrecios(dto as any);

    expect(resultado).toEqual(respuestaAjuste);
    expect(mockZapatosService.ajustarPrecios).toHaveBeenCalledWith(dto);
  });

  it('debería llamar a service.activar con el ID correspondiente', async () => {
    const id = 10;
    const mockResultado = { id_modelo: id, nombre_modelo: 'Air Max', activo: true };
    mockZapatosService.activar.mockResolvedValue(mockResultado);

    const resultado = await controller.activar(id);

    expect(mockZapatosService.activar).toHaveBeenCalledWith(id);
    expect(resultado).toEqual(mockResultado);
  });

  it('debería llamar a service.inactivar al ejecutar inactivar con el ID correspondiente', async () => {
    const id = 10;
    const mockResultado = { id_modelo: id, nombre_modelo: 'Air Max', activo: false };
    mockZapatosService.inactivar.mockResolvedValue(mockResultado);

    const resultado = await controller.inactivar(id);

    expect(mockZapatosService.inactivar).toHaveBeenCalledWith(id);
    expect(resultado).toEqual(mockResultado);
  });

  it('debería invocar a service.eliminar al llamar a eliminar por DELETE', async () => {
    const id = 15;
    const mockResultado = { id_modelo: id, nombre_modelo: 'Air Force 1' };
    mockZapatosService.eliminar.mockResolvedValue(mockResultado);

    const resultado = await controller.eliminar(id);

    expect(mockZapatosService.eliminar).toHaveBeenCalledWith(id);
    expect(resultado).toEqual(mockResultado);
  });
});
