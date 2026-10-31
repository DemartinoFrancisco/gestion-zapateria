import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ZapatosController } from './zapatos.controller.js';
import { ZapatosService } from './zapatos.service.js';

describe('ZapatosController (Unit Tests)', () => {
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

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('debería estar definido el controlador', () => {
    expect(controller).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // POST /zapatos: Crear Modelo de Zapato
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.create con el DTO recibido y devolver el zapato creado', async () => {
    // 1. ARRANGE
    const dto = {
      nombre_modelo: 'Air Force 1',
      id_marca: 1,
      id_categoria: 2,
      precio_lista: 85000,
    };
    const zapatoCreado = { id_modelo: 1, ...dto, activo: true };
    vi.spyOn(service, 'create').mockResolvedValue(zapatoCreado as any);

    // 2. ACT
    const resultado = await controller.create(dto as any);

    // 3. ASSERT
    expect(resultado).toEqual(zapatoCreado);
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /zapatos: Listar Zapatos con filtros
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findAll con los filtros de búsqueda', async () => {
    // 1. ARRANGE
    const filtros = { marca: 'Nike', page: 1, limit: 10 };
    const respuestaEsperada = {
      data: [{ id_modelo: 1, nombre_modelo: 'Air Force 1' }],
      meta: { total: 1, page: 1, lastPage: 1 },
    };
    vi.spyOn(service, 'findAll').mockResolvedValue(respuestaEsperada as any);

    // 2. ACT
    const resultado = await controller.findAll(filtros as any);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaEsperada);
    expect(service.findAll).toHaveBeenCalledWith(filtros);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /zapatos/:id: Obtener Zapato por ID
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findOne con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 5;
    const zapato = { id_modelo: id, nombre_modelo: 'Pegasus', activo: true };
    vi.spyOn(service, 'findOne').mockResolvedValue(zapato as any);

    // 2. ACT
    const resultado = await controller.findOne(id);

    // 3. ASSERT
    expect(resultado).toEqual(zapato);
    expect(service.findOne).toHaveBeenCalledWith(id);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /zapatos/:id: Actualizar Zapato
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.update con el ID y DTO correspondientes', async () => {
    // 1. ARRANGE
    const id = 5;
    const dto = { precio_lista: 90000 };
    const zapatoActualizado = { id_modelo: id, nombre_modelo: 'Pegasus', precio_lista: 90000 };
    vi.spyOn(service, 'update').mockResolvedValue(zapatoActualizado as any);

    // 2. ACT
    const resultado = await controller.update(id, dto as any);

    // 3. ASSERT
    expect(resultado).toEqual(zapatoActualizado);
    expect(service.update).toHaveBeenCalledWith(id, dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /zapatos/ajustar-precios: Ajuste masivo porcentual
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.ajustarPrecios con el DTO de ajuste', async () => {
    // 1. ARRANGE
    const dto = { porcentaje: 15, marca: 'Nike' };
    const respuestaAjuste = {
      message: 'Precios ajustados con éxito (+15%)',
      zapatosModificados: 3,
    };
    vi.spyOn(service, 'ajustarPrecios').mockResolvedValue(respuestaAjuste as any);

    // 2. ACT
    const resultado = await controller.ajustarPrecios(dto as any);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaAjuste);
    expect(service.ajustarPrecios).toHaveBeenCalledWith(dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /zapatos/:id/activar: Reactivar zapato
  // ───────────────────────────────────────────────────────────────────────────
  it('debería llamar a service.activar con el ID correspondiente', async () => {
    // 1. ARRANGE
    const id = 10;
    const mockResultado = { id_modelo: id, nombre_modelo: 'Air Max', activo: true };
    const spy = vi.spyOn(service, 'activar').mockResolvedValue(mockResultado as any);

    // 2. ACT
    const resultado = await controller.activar(id);

    // 3. ASSERT
    expect(spy).toHaveBeenCalledWith(id);
    expect(resultado).toEqual(mockResultado);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /zapatos/:id/inactivar: Inactivar zapato
  // ───────────────────────────────────────────────────────────────────────────
  it('debería llamar a service.remove al ejecutar inactivar con el ID correspondiente', async () => {
    // 1. ARRANGE
    const id = 10;
    const mockResultado = { id_modelo: id, nombre_modelo: 'Air Max', activo: false };
    const spy = vi.spyOn(service, 'remove').mockResolvedValue(mockResultado as any);

    // 2. ACT
    const resultado = await controller.inactivar(id);

    // 3. ASSERT
    expect(spy).toHaveBeenCalledWith(id);
    expect(resultado).toEqual(mockResultado);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // DELETE /zapatos/:id: Eliminación / Inactivación por compatibilidad
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.remove al llamar a remove por DELETE', async () => {
    // 1. ARRANGE
    const id = 15;
    const mockResultado = { id_modelo: id, nombre_modelo: 'Air Force 1', activo: false };
    vi.spyOn(service, 'remove').mockResolvedValue(mockResultado as any);

    // 2. ACT
    const resultado = await controller.remove(id);

    // 3. ASSERT
    expect(service.remove).toHaveBeenCalledWith(id);
    expect(resultado).toEqual(mockResultado);
  });
});
