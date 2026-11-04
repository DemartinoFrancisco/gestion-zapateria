import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CategoriasService } from './categorias.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';

const mockPrismaService = {
  categorias: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  modelos_zapatos: {
    updateMany: vi.fn(),
  },
  $transaction: vi.fn((cb) => cb(mockPrismaService)),
};

describe('CategoriasService (Unit Tests)', () => {
  let service: CategoriasService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriasService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<CategoriasService>(CategoriasService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 1: create() exitoso
  // ───────────────────────────────────────────────────────────────────────────
  it('debería crear una categoría y retornar el registro generado', async () => {
    const dto: CreateCategoriaDto = {
      nombre_categoria: 'Botas',
    };

    const categoriaGuardada = {
      id_categoria: 1,
      nombre_categoria: 'Botas',
    };

    mockPrismaService.categorias.create.mockResolvedValue(categoriaGuardada);

    const resultado = await service.create(dto);

    expect(resultado).toEqual(categoriaGuardada);
    expect(mockPrismaService.categorias.create).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.categorias.create).toHaveBeenCalledWith({
      data: dto,
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 2: create() con nombre duplicado (Error P2002)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si el nombre ya existe (P2002)', async () => {
    const dto: CreateCategoriaDto = {
      nombre_categoria: 'Botas',
    };

    const errorP2002 = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: '7.0.0',
      },
    );

    mockPrismaService.categorias.create.mockRejectedValue(errorP2002);

    await expect(service.create(dto)).rejects.toThrow(ConflictException);
    await expect(service.create(dto)).rejects.toThrow(
      'La categoría "Botas" ya existe',
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 3: findOne() categoría no existente
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException si la categoría no existe', async () => {
    const idInexistente = 999;
    mockPrismaService.categorias.findUnique.mockResolvedValue(null);

    await expect(service.findOne(idInexistente)).rejects.toThrow(NotFoundException);
    await expect(service.findOne(idInexistente)).rejects.toThrow(
      `La categoría con id ${idInexistente} no fue encontrada`,
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 4: remove() con zapatos asociados (Error P2003 de Foreign Key)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si tiene zapatos asociados al intentar borrarla (P2003)', async () => {
    const idCategoria = 1;
    const categoriaExistente = {
      id_categoria: idCategoria,
      nombre_categoria: 'Sandalias',
    };

    mockPrismaService.categorias.findUnique.mockResolvedValue(categoriaExistente);

    const errorP2003 = new Prisma.PrismaClientKnownRequestError(
      'Foreign key constraint failed',
      {
        code: 'P2003',
        clientVersion: '7.0.0',
      },
    );

    mockPrismaService.categorias.delete.mockRejectedValue(errorP2003);

    await expect(service.remove(idCategoria)).rejects.toThrow(ConflictException);
    await expect(service.remove(idCategoria)).rejects.toThrow(
      'No se puede borrar la categoría porque tiene zapatos asociados en el inventario',
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 5: inactivarZapatos() — con banderas
  // Verifica que la inactivación en cascada toque únicamente `categoria_activa`
  // y NO el campo `activo` del zapato (para preservar su estado individual)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería inactivar la bandera categoria_activa de los zapatos asociados sin tocar su campo activo individual', async () => {
    const idCategoria = 1;
    const categoriaExistente = {
      id_categoria: idCategoria,
      nombre_categoria: 'Deportivo',
    };

    mockPrismaService.categorias.findUnique.mockResolvedValue(categoriaExistente);
    mockPrismaService.categorias.update.mockResolvedValue({ ...categoriaExistente, activa: false });
    mockPrismaService.modelos_zapatos.updateMany.mockResolvedValue({ count: 8 });

    const resultado = await service.inactivarZapatos(idCategoria);

    expect(resultado).toEqual({
      message: `Zapatos asociados a la categoría con id ${idCategoria} inactivados con éxito`,
      zapatosInactivados: 8,
    });
    expect(mockPrismaService.categorias.update).toHaveBeenCalledWith({
      where: { id_categoria: idCategoria },
      data: { activa: false },
    });
    // ASERCIÓN CLAVE: se debe actualizar `categoria_activa`, NO `activo`
    expect(mockPrismaService.modelos_zapatos.updateMany).toHaveBeenCalledWith({
      where: { id_categoria: idCategoria, categoria_activa: true },
      data: { categoria_activa: false },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 6: activarZapatos() — con banderas
  // Verifica que la reactivación en cascada solo restaure `categoria_activa`
  // y NO sobrescriba el campo `activo` individual de cada zapato
  // ───────────────────────────────────────────────────────────────────────────
  it('debería restaurar la bandera categoria_activa de los zapatos asociados sin tocar su campo activo individual', async () => {
    const idCategoria = 1;
    const categoriaExistente = {
      id_categoria: idCategoria,
      nombre_categoria: 'Deportivo',
    };

    mockPrismaService.categorias.findUnique.mockResolvedValue(categoriaExistente);
    mockPrismaService.categorias.update.mockResolvedValue({ ...categoriaExistente, activa: true });
    mockPrismaService.modelos_zapatos.updateMany.mockResolvedValue({ count: 8 });

    const resultado = await service.activarZapatos(idCategoria);

    expect(resultado).toEqual({
      message: `Zapatos asociados a la categoría con id ${idCategoria} reactivados con éxito`,
      zapatosReactivados: 8,
    });
    expect(mockPrismaService.categorias.update).toHaveBeenCalledWith({
      where: { id_categoria: idCategoria },
      data: { activa: true },
    });
    // ASERCIÓN CLAVE: se debe restaurar `categoria_activa`, NO sobreescribir `activo`
    expect(mockPrismaService.modelos_zapatos.updateMany).toHaveBeenCalledWith({
      where: { id_categoria: idCategoria, categoria_activa: false },
      data: { categoria_activa: true },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 7: findAll() con paginación
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar las categorías paginadas junto con los metadatos correspondientes', async () => {
    const mockCategorias = [
      { id_categoria: 1, nombre_categoria: 'Botas' },
      { id_categoria: 2, nombre_categoria: 'Zapatillas' },
    ];

    mockPrismaService.categorias.count.mockResolvedValue(15);
    mockPrismaService.categorias.findMany.mockResolvedValue(mockCategorias);

    const resultado = await service.findAll({ page: 1, limit: 10 });

    expect(resultado).toEqual({
      data: mockCategorias,
      meta: {
        total: 15,
        page: 1,
        lastPage: 2,
      },
    });

    expect(mockPrismaService.categorias.count).toHaveBeenCalledWith({ where: {} });
    expect(mockPrismaService.categorias.findMany).toHaveBeenCalledWith({
      where: {},
      skip: 0,
      take: 10,
      orderBy: { id_categoria: 'asc' },
    });
  });

  it('debería filtrar categorías en servidor por texto o por ID numérico cuando se envía search', async () => {
    mockPrismaService.categorias.count.mockResolvedValue(1);
    mockPrismaService.categorias.findMany.mockResolvedValue([{ id_categoria: 2, nombre_categoria: 'Running', activa: true }]);

    await service.findAll({ page: 1, limit: 20, search: 'Run' });
    expect(mockPrismaService.categorias.findMany).toHaveBeenCalledWith({
      where: { nombre_categoria: { contains: 'Run' } },
      skip: 0,
      take: 20,
      orderBy: { id_categoria: 'asc' },
    });

    await service.findAll({ page: 1, limit: 20, search: '2', activa: true });
    expect(mockPrismaService.categorias.findMany).toHaveBeenLastCalledWith({
      where: { OR: [{ nombre_categoria: { contains: '2' } }, { id_categoria: 2 }], activa: true },
      skip: 0,
      take: 20,
      orderBy: { id_categoria: 'asc' },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 8: findOne() exitoso
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar la categoría encontrada cuando el ID existe', async () => {
    // 1. ARRANGE
    const idCat = 1;
    const catEsperada = { id_categoria: idCat, nombre_categoria: 'Botas' };
    mockPrismaService.categorias.findUnique.mockResolvedValue(catEsperada);

    // 2. ACT
    const resultado = await service.findOne(idCat);

    // 3. ASSERT
    expect(resultado).toEqual(catEsperada);
    expect(mockPrismaService.categorias.findUnique).toHaveBeenCalledWith({
      where: { id_categoria: idCat },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 9: update() exitoso
  // ───────────────────────────────────────────────────────────────────────────
  it('debería actualizar el nombre de la categoría correctamente', async () => {
    // 1. ARRANGE
    const idCat = 1;
    const catExistente = { id_categoria: idCat, nombre_categoria: 'Botas' };
    const dtoUpdate = { nombre_categoria: 'Botas de Montaña' };
    const catActualizada = { id_categoria: idCat, nombre_categoria: 'Botas de Montaña' };

    mockPrismaService.categorias.findUnique.mockResolvedValue(catExistente);
    mockPrismaService.categorias.update.mockResolvedValue(catActualizada);

    // 2. ACT
    const resultado = await service.update(idCat, dtoUpdate);

    // 3. ASSERT
    expect(resultado).toEqual(catActualizada);
    expect(mockPrismaService.categorias.update).toHaveBeenCalledWith({
      where: { id_categoria: idCat },
      data: dtoUpdate,
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 10: update() con colisión de nombre único (Error P2002)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si el nuevo nombre de categoría ya existe (P2002)', async () => {
    // 1. ARRANGE
    const idCat = 1;
    const catExistente = { id_categoria: idCat, nombre_categoria: 'Botas' };
    const dtoUpdate = { nombre_categoria: 'Sandalias' };

    mockPrismaService.categorias.findUnique.mockResolvedValue(catExistente);
    const errorP2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '7.0.0',
    });
    mockPrismaService.categorias.update.mockRejectedValue(errorP2002);

    // 2. ACT & 3. ASSERT
    await expect(service.update(idCat, dtoUpdate)).rejects.toThrow(ConflictException);
    await expect(service.update(idCat, dtoUpdate)).rejects.toThrow('La categoría "Sandalias" ya existe');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 11: update() cuando la categoría no existe (P2025)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException al intentar actualizar una categoría inexistente (P2025)', async () => {
    const idInexistente = 999;
    mockPrismaService.categorias.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: '7.0.0',
      }),
    );

    await expect(service.update(idInexistente, { nombre_categoria: 'Nueva' })).rejects.toThrow(NotFoundException);
    expect(mockPrismaService.categorias.findUnique).not.toHaveBeenCalled();
  });

  it('debería lanzar NotFoundException en remove(), inactivarZapatos() y activarZapatos() si la categoría no existe (P2025)', async () => {
    const errorP2025 = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '7.0.0',
    });

    mockPrismaService.categorias.delete.mockRejectedValueOnce(errorP2025);
    await expect(service.remove(999)).rejects.toThrow(NotFoundException);

    mockPrismaService.categorias.update.mockRejectedValueOnce(errorP2025);
    await expect(service.inactivarZapatos(999)).rejects.toThrow(NotFoundException);

    mockPrismaService.categorias.update.mockRejectedValueOnce(errorP2025);
    await expect(service.activarZapatos(999)).rejects.toThrow(NotFoundException);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 12: remove() exitoso (sin zapatos asociados)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería eliminar físicamente la categoría si existe y no tiene modelos asociados', async () => {
    // 1. ARRANGE
    const idCat = 3;
    const catExistente = { id_categoria: idCat, nombre_categoria: 'Pantuflas' };

    mockPrismaService.categorias.findUnique.mockResolvedValue(catExistente);
    mockPrismaService.categorias.delete.mockResolvedValue(catExistente);

    // 2. ACT
    const resultado = await service.remove(idCat);

    // 3. ASSERT
    expect(resultado).toEqual(catExistente);
    expect(mockPrismaService.categorias.delete).toHaveBeenCalledWith({
      where: { id_categoria: idCat },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 13: Manejo de errores no capturados (rethrow genérico)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería relanzar cualquier error inesperado en create() que no sea P2002', async () => {
    // 1. ARRANGE
    const errorGenerico = new Error('Database connection failed');
    mockPrismaService.categorias.create.mockRejectedValue(errorGenerico);

    // 2. ACT & 3. ASSERT
    await expect(service.create({ nombre_categoria: 'Running' })).rejects.toThrow('Database connection failed');
  });

  it('debería relanzar cualquier error inesperado en remove() que no sea P2003', async () => {
    // 1. ARRANGE
    const idCat = 4;
    mockPrismaService.categorias.findUnique.mockResolvedValue({ id_categoria: idCat, nombre_categoria: 'Urbana' });
    const errorInesperado = new Error('Internal database timeout');
    mockPrismaService.categorias.delete.mockRejectedValue(errorInesperado);

    // 2. ACT & 3. ASSERT
    await expect(service.remove(idCat)).rejects.toThrow('Internal database timeout');
  });

  it('debería relanzar cualquier error inesperado en update() que no sea P2002', async () => {
    // 1. ARRANGE
    const idCat = 5;
    mockPrismaService.categorias.findUnique.mockResolvedValue({ id_categoria: idCat, nombre_categoria: 'Casual' });
    const errorInesperado = new Error('Lock wait timeout');
    mockPrismaService.categorias.update.mockRejectedValue(errorInesperado);

    // 2. ACT & 3. ASSERT
    await expect(service.update(idCat, { nombre_categoria: 'Casual Elegante' })).rejects.toThrow('Lock wait timeout');
  });
});


