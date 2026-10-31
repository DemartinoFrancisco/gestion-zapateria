import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MarcasController } from './marcas.controller.js';
import { MarcasService } from './marcas.service.js';
import { CreateMarcaDto } from './dto/create-marca.dto.js';
import { UpdateMarcaDto } from './dto/update-marca.dto.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';

describe('MarcasController (Unit Tests)', () => {
  let controller: MarcasController;
  let service: MarcasService;

  const mockMarcasService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    inactivarZapatos: vi.fn(),
    activarZapatos: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MarcasController],
      providers: [
        {
          provide: MarcasService,
          useValue: mockMarcasService,
        },
      ],
    }).compile();

    controller = module.get<MarcasController>(MarcasController);
    service = module.get<MarcasService>(MarcasService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('debería estar definido el controlador', () => {
    expect(controller).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // POST /marcas: Crear Marca
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.create con el DTO recibido y devolver el resultado', async () => {
    // 1. ARRANGE
    const dto: CreateMarcaDto = { nombre_marca: 'Puma' };
    const marcaCreada = { id_marca: 1, nombre_marca: 'Puma' };
    mockMarcasService.create.mockResolvedValue(marcaCreada);

    // 2. ACT
    const resultado = await controller.create(dto);

    // 3. ASSERT
    expect(resultado).toEqual(marcaCreada);
    expect(mockMarcasService.create).toHaveBeenCalledWith(dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /marcas: Listar Marcas con paginación
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findAll con los parámetros de paginación', async () => {
    // 1. ARRANGE
    const paginacionDto: PaginacionDto = { page: 1, limit: 10 };
    const respuestaPaginada = {
      data: [{ id_marca: 1, nombre_marca: 'Nike' }],
      meta: { total: 1, page: 1, lastPage: 1 },
    };
    mockMarcasService.findAll.mockResolvedValue(respuestaPaginada);

    // 2. ACT
    const resultado = await controller.findAll(paginacionDto);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaPaginada);
    expect(mockMarcasService.findAll).toHaveBeenCalledWith(paginacionDto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /marcas/:id: Obtener Marca por ID
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findOne con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 1;
    const marca = { id_marca: id, nombre_marca: 'Adidas' };
    mockMarcasService.findOne.mockResolvedValue(marca);

    // 2. ACT
    const resultado = await controller.findOne(id);

    // 3. ASSERT
    expect(resultado).toEqual(marca);
    expect(mockMarcasService.findOne).toHaveBeenCalledWith(id);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /marcas/:id: Actualizar Marca
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.update con el ID y DTO correspondientes', async () => {
    // 1. ARRANGE
    const id = 1;
    const dto: UpdateMarcaDto = { nombre_marca: 'Adidas Original' };
    const marcaActualizada = { id_marca: id, nombre_marca: 'Adidas Original' };
    mockMarcasService.update.mockResolvedValue(marcaActualizada);

    // 2. ACT
    const resultado = await controller.update(id, dto);

    // 3. ASSERT
    expect(resultado).toEqual(marcaActualizada);
    expect(mockMarcasService.update).toHaveBeenCalledWith(id, dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // DELETE /marcas/:id: Eliminar Marca
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.remove con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 2;
    const marcaBorrada = { id_marca: id, nombre_marca: 'Reebok' };
    mockMarcasService.remove.mockResolvedValue(marcaBorrada);

    // 2. ACT
    const resultado = await controller.remove(id);

    // 3. ASSERT
    expect(resultado).toEqual(marcaBorrada);
    expect(mockMarcasService.remove).toHaveBeenCalledWith(id);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /marcas/:id/inactivar-zapatos: Inactivar en cascada
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.inactivarZapatos con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 3;
    const respuestaInactivacion = {
      message: 'Zapatos asociados a la marca con id 3 inactivados con éxito',
      zapatosInactivados: 4,
    };
    mockMarcasService.inactivarZapatos.mockResolvedValue(respuestaInactivacion);

    // 2. ACT
    const resultado = await controller.inactivarZapatos(id);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaInactivacion);
    expect(mockMarcasService.inactivarZapatos).toHaveBeenCalledWith(id);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /marcas/:id/activar-zapatos: Reactivar en cascada
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.activarZapatos con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 3;
    const respuestaActivacion = {
      message: 'Zapatos asociados a la marca con id 3 reactivados con éxito',
      zapatosReactivados: 4,
    };
    mockMarcasService.activarZapatos.mockResolvedValue(respuestaActivacion);

    // 2. ACT
    const resultado = await controller.activarZapatos(id);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaActivacion);
    expect(mockMarcasService.activarZapatos).toHaveBeenCalledWith(id);
  });
});

