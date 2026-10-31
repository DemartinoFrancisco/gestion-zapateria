import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CategoriasController } from './categorias.controller.js';
import { CategoriasService } from './categorias.service.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';

describe('CategoriasController (Unit Tests)', () => {
  let controller: CategoriasController;
  let service: CategoriasService;

  const mockCategoriasService = {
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
      controllers: [CategoriasController],
      providers: [
        {
          provide: CategoriasService,
          useValue: mockCategoriasService,
        },
      ],
    }).compile();

    controller = module.get<CategoriasController>(CategoriasController);
    service = module.get<CategoriasService>(CategoriasService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('debería estar definido el controlador', () => {
    expect(controller).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // POST /categorias: Crear Categoría
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.create con el DTO recibido y devolver el resultado', async () => {
    // 1. ARRANGE
    const dto: CreateCategoriaDto = { nombre_categoria: 'Botas' };
    const categoriaCreada = { id_categoria: 1, nombre_categoria: 'Botas' };
    mockCategoriasService.create.mockResolvedValue(categoriaCreada);

    // 2. ACT
    const resultado = await controller.create(dto);

    // 3. ASSERT
    expect(resultado).toEqual(categoriaCreada);
    expect(mockCategoriasService.create).toHaveBeenCalledWith(dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /categorias: Listar Categorías con paginación
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findAll con los parámetros de paginación', async () => {
    // 1. ARRANGE
    const paginacionDto: PaginacionDto = { page: 1, limit: 10 };
    const respuestaPaginada = {
      data: [{ id_categoria: 1, nombre_categoria: 'Botas' }],
      meta: { total: 1, page: 1, lastPage: 1 },
    };
    mockCategoriasService.findAll.mockResolvedValue(respuestaPaginada);

    // 2. ACT
    const resultado = await controller.findAll(paginacionDto);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaPaginada);
    expect(mockCategoriasService.findAll).toHaveBeenCalledWith(paginacionDto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /categorias/:id: Obtener Categoría por ID
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findOne con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 1;
    const categoria = { id_categoria: id, nombre_categoria: 'Zapatillas' };
    mockCategoriasService.findOne.mockResolvedValue(categoria);

    // 2. ACT
    const resultado = await controller.findOne(id);

    // 3. ASSERT
    expect(resultado).toEqual(categoria);
    expect(mockCategoriasService.findOne).toHaveBeenCalledWith(id);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /categorias/:id: Actualizar Categoría
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.update con el ID y DTO correspondientes', async () => {
    // 1. ARRANGE
    const id = 1;
    const dto: UpdateCategoriaDto = { nombre_categoria: 'Zapatillas Urbanas' };
    const categoriaActualizada = { id_categoria: id, nombre_categoria: 'Zapatillas Urbanas' };
    mockCategoriasService.update.mockResolvedValue(categoriaActualizada);

    // 2. ACT
    const resultado = await controller.update(id, dto);

    // 3. ASSERT
    expect(resultado).toEqual(categoriaActualizada);
    expect(mockCategoriasService.update).toHaveBeenCalledWith(id, dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // DELETE /categorias/:id: Eliminar Categoría
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.remove con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 2;
    const categoriaBorrada = { id_categoria: id, nombre_categoria: 'Sandalias' };
    mockCategoriasService.remove.mockResolvedValue(categoriaBorrada);

    // 2. ACT
    const resultado = await controller.remove(id);

    // 3. ASSERT
    expect(resultado).toEqual(categoriaBorrada);
    expect(mockCategoriasService.remove).toHaveBeenCalledWith(id);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /categorias/:id/inactivar-zapatos: Inactivar en cascada
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.inactivarZapatos con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 3;
    const respuestaInactivacion = {
      message: 'Zapatos asociados a la categoría con id 3 inactivados con éxito',
      zapatosInactivados: 6,
    };
    mockCategoriasService.inactivarZapatos.mockResolvedValue(respuestaInactivacion);

    // 2. ACT
    const resultado = await controller.inactivarZapatos(id);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaInactivacion);
    expect(mockCategoriasService.inactivarZapatos).toHaveBeenCalledWith(id);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PATCH /categorias/:id/activar-zapatos: Reactivar en cascada
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.activarZapatos con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 3;
    const respuestaActivacion = {
      message: 'Zapatos asociados a la categoría con id 3 reactivados con éxito',
      zapatosReactivados: 6,
    };
    mockCategoriasService.activarZapatos.mockResolvedValue(respuestaActivacion);

    // 2. ACT
    const resultado = await controller.activarZapatos(id);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaActivacion);
    expect(mockCategoriasService.activarZapatos).toHaveBeenCalledWith(id);
  });
});

