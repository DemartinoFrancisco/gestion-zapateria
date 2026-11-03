import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { StockService } from './stock.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStockDto } from './dto/create-stock.dto.js';

// ─────────────────────────────────────────────────────────────────────────────
// TEST DOUBLE: Mock del PrismaService para inventario_talles y modelos_zapatos
// ─────────────────────────────────────────────────────────────────────────────
const mockPrismaService = {
  modelos_zapatos: {
    findUnique: vi.fn(),
  },
  inventario_talles: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  movimientos_stock: {
    count: vi.fn(),
  },
};

describe('StockService (Unit Tests)', () => {
  let service: StockService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StockService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<StockService>(StockService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 1: create() exitoso (zapato existe y está activo)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería registrar un nuevo talle correctamente con stock inicial 0 si el zapato existe y está activo', async () => {
    const createDto: CreateStockDto = {
      id_modelo: 1,
      talle: 42.5,
    };

    const zapatoActivo = {
      id_modelo: 1,
      nombre_modelo: 'Air Force 1',
      activo: true,
    };

    const stockGuardado = {
      id_inventario: 1,
      id_modelo: 1,
      talle: 42.5,
      stock_actual: 0,
    };

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(zapatoActivo);
    mockPrismaService.inventario_talles.create.mockResolvedValue(stockGuardado);

    const resultado = await service.create(createDto);

    expect(resultado).toEqual(stockGuardado);
    expect(mockPrismaService.modelos_zapatos.findUnique).toHaveBeenCalledWith({
      where: { id_modelo: createDto.id_modelo },
    });
    expect(mockPrismaService.inventario_talles.create).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.inventario_talles.create).toHaveBeenCalledWith({
      data: {
        id_modelo: createDto.id_modelo,
        talle: createDto.talle,
        stock_actual: 0,
      },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 2: create() con modelo inexistente (findUnique retorna null)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException si el modelo de zapato no existe', async () => {
    const createDto: CreateStockDto = {
      id_modelo: 999,
      talle: 40,
    };

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(null);

    await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    await expect(service.create(createDto)).rejects.toThrow(
      'El modelo de zapato no existe',
    );
    expect(mockPrismaService.inventario_talles.create).not.toHaveBeenCalled();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 3: create() con modelo inactivo (activo: false)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar BadRequestException si el zapato existe pero está inactivo', async () => {
    const createDto: CreateStockDto = {
      id_modelo: 1,
      talle: 40,
    };

    const zapatoInactivo = {
      id_modelo: 1,
      nombre_modelo: 'Zapato Descontinuado',
      activo: false,
    };

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(zapatoInactivo);

    await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
    await expect(service.create(createDto)).rejects.toThrow(
      'No se pueden registrar nuevos talles en un modelo inactivo',
    );
    expect(mockPrismaService.inventario_talles.create).not.toHaveBeenCalled();
  });

  it('debería lanzar BadRequestException si la marca o categoría del modelo están inactivas', async () => {
    const createDto: CreateStockDto = {
      id_modelo: 1,
      talle: 40,
    };

    const zapatoMarcaInactiva = {
      id_modelo: 1,
      nombre_modelo: 'Zapato Con Marca Inactiva',
      activo: true,
      marca_activa: false,
      categoria_activa: true,
    };

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(zapatoMarcaInactiva);

    await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
    await expect(service.create(createDto)).rejects.toThrow(
      'No se pueden registrar nuevos talles en un modelo inactivo',
    );
    expect(mockPrismaService.inventario_talles.create).not.toHaveBeenCalled();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 4: create() con talle duplicado para el modelo (Error P2002)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si el modelo ya tiene registrado ese talle (P2002)', async () => {
    const createDto: CreateStockDto = {
      id_modelo: 1,
      talle: 42.5,
    };

    const zapatoActivo = {
      id_modelo: 1,
      nombre_modelo: 'Air Force 1',
      activo: true,
    };

    const errorP2002 = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: '7.0.0',
      },
    );

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(zapatoActivo);
    mockPrismaService.inventario_talles.create.mockRejectedValue(errorP2002);

    await expect(service.create(createDto)).rejects.toThrow(ConflictException);
    await expect(service.create(createDto)).rejects.toThrow(
      'Este zapato ya tiene este talle registrado',
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 5: create() con modelo inexistente en base de datos (Error P2003). solo si llega a pasar que pasa el test 2 porque el zapato existía al consultarlo,
  //  pero otro usuario o proceso lo eliminó físicamente un milisegundo antes de insertarlo en inventario)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException si Prisma arroja P2003 de FK', async () => {
    const createDto: CreateStockDto = {
      id_modelo: 999,
      talle: 40,
    };

    const zapatoActivo = {
      id_modelo: 999,
      nombre_modelo: 'Modelo Raro',
      activo: true,
    };

    const errorP2003 = new Prisma.PrismaClientKnownRequestError(
      'Foreign key constraint failed',
      {
        code: 'P2003',
        clientVersion: '7.0.0',
      },
    );

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(zapatoActivo);
    mockPrismaService.inventario_talles.create.mockRejectedValue(errorP2003);

    await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    await expect(service.create(createDto)).rejects.toThrow(
      'El modelo de zapato no existe',
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 6: findAll()
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar todos los registros de inventario', async () => {
    const inventarioMock = [
      { id_inventario: 1, id_modelo: 1, talle: 41, stock_actual: 10 },
      { id_inventario: 2, id_modelo: 1, talle: 42, stock_actual: 5 },
    ];

    mockPrismaService.inventario_talles.findMany.mockResolvedValue(
      inventarioMock,
    );
    mockPrismaService.inventario_talles.count.mockResolvedValue(2);

    const resultado = await service.findAll();

    expect(resultado.data).toEqual(inventarioMock);
    expect(resultado.meta.total).toBe(2);
    expect(resultado.meta.lastPage).toBe(1);
    expect(mockPrismaService.inventario_talles.findMany).toHaveBeenCalledTimes(1);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 7: findOne() exitoso
  // ───────────────────────────────────────────────────────────────────────────
  it('debería encontrar y retornar un registro de inventario por su ID', async () => {
    const stockMock = {
      id_inventario: 1,
      id_modelo: 1,
      talle: 42,
      stock_actual: 8,
    };

    mockPrismaService.inventario_talles.findUnique.mockResolvedValue(stockMock);

    const resultado = await service.findOne(1);

    expect(resultado).toEqual(stockMock);
    expect(mockPrismaService.inventario_talles.findUnique).toHaveBeenCalledWith({
      where: { id_inventario: 1 },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 8: findOne() no existente
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException si el id_inventario no existe', async () => {
    const idInexistente = 999;
    mockPrismaService.inventario_talles.findUnique.mockResolvedValue(null);

    await expect(service.findOne(idInexistente)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.findOne(idInexistente)).rejects.toThrow(
      `El registro de inventario con id ${idInexistente} no fue encontrado`,
    );
  });


  // ───────────────────────────────────────────────────────────────────────────
  // CASO 9: remove() con movimientos asociados (P2003 ON DELETE RESTRICT)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si el registro de inventario tiene movimientos de stock asociados (P2003)', async () => {
    const id = 1;
    const errorP2003 = new Prisma.PrismaClientKnownRequestError(
      'Foreign key constraint failed',
      { code: 'P2003', clientVersion: '7.0.0' },
    );
    mockPrismaService.inventario_talles.delete.mockRejectedValue(errorP2003);

    await expect(service.remove(id)).rejects.toThrow(ConflictException);
    await expect(service.remove(id)).rejects.toThrow(
      'No se puede eliminar el talle porque ya posee movimientos de stock en el historial de auditoría',
    );
    expect(mockPrismaService.movimientos_stock.count).not.toHaveBeenCalled();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 10: remove() borrado físico exitoso en un único round-trip (sin TOCTOU)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería eliminar físicamente el registro de inventario si no posee movimientos de stock', async () => {
    const id = 1;
    const stockExistente = {
      id_inventario: id,
      id_modelo: 1,
      talle: 42,
      stock_actual: 0,
    };

    mockPrismaService.inventario_talles.delete.mockResolvedValue(stockExistente);

    const resultado = await service.remove(id);

    expect(resultado).toEqual(stockExistente);
    expect(mockPrismaService.inventario_talles.delete).toHaveBeenCalledWith({
      where: { id_inventario: id },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 11: findByModelo() con relaciones incluidas y orden por talle
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar el listado de talles y stock para un modelo específico ordenado por talle', async () => {
    const idModelo = 2;
    const tallesDelModelo = [
      { id_inventario: 10, id_modelo: idModelo, talle: 39, stock_actual: 4 },
      { id_inventario: 11, id_modelo: idModelo, talle: 40, stock_actual: 8 },
      { id_inventario: 12, id_modelo: idModelo, talle: 41, stock_actual: 12 },
    ];

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue({
      id_modelo: idModelo,
    });
    mockPrismaService.inventario_talles.findMany.mockResolvedValue(
      tallesDelModelo,
    );

    const resultado = await service.findByModelo(idModelo);

    expect(resultado).toEqual(tallesDelModelo);
    expect(mockPrismaService.modelos_zapatos.findUnique).toHaveBeenCalledWith({
      where: { id_modelo: idModelo },
      select: { id_modelo: true },
    });
    expect(mockPrismaService.inventario_talles.findMany).toHaveBeenCalledWith({
      where: { id_modelo: idModelo },
      orderBy: { talle: 'asc' },
      include: {
        modelos_zapatos: {
          include: {
            marcas: true,
            categorias: true,
          },
        },
      },
    });
  });

  it('debería lanzar NotFoundException en findByModelo() si el modelo de zapato no existe', async () => {
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(null);

    await expect(service.findByModelo(999)).rejects.toThrow(NotFoundException);
    await expect(service.findByModelo(999)).rejects.toThrow(
      'El modelo de zapato no existe',
    );
    expect(mockPrismaService.inventario_talles.findMany).not.toHaveBeenCalled();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 12: create() con error no controlado de base de datos
  // ───────────────────────────────────────────────────────────────────────────
  it('debería relanzar cualquier error inesperado en create() que no sea P2002 ni P2003', async () => {
    // 1. ARRANGE
    const createDto: CreateStockDto = { id_modelo: 1, talle: 41 };
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue({ id_modelo: 1, activo: true });
    mockPrismaService.inventario_talles.create.mockRejectedValue(new Error('Connection failure'));

    // 2. ACT & 3. ASSERT
    await expect(service.create(createDto)).rejects.toThrow('Connection failure');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 13: remove() cuando el registro de inventario no existe (P2025)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException al intentar eliminar un talle inexistente (P2025)', async () => {
    const idInexistente = 999;
    const errorP2025 = new Prisma.PrismaClientKnownRequestError(
      'Record to delete does not exist',
      { code: 'P2025', clientVersion: '7.0.0' },
    );
    mockPrismaService.inventario_talles.delete.mockRejectedValue(errorP2025);

    await expect(service.remove(idInexistente)).rejects.toThrow(NotFoundException);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 14: findAll() con paginación y filtros relacionales en servidor
  // ───────────────────────────────────────────────────────────────────────────
  it('debería soportar paginación y filtros relacionales con orden determinístico', async () => {
    // 1. ARRANGE
    mockPrismaService.inventario_talles.count.mockResolvedValue(35);
    mockPrismaService.inventario_talles.findMany.mockResolvedValue([
      { id_inventario: 11, id_modelo: 1, talle: 42, stock_actual: 0 },
    ]);

    // 2. ACT
    const resultado = await service.findAll({
      page: 2,
      limit: 10,
      id_marca: 1,
      id_categoria: 2,
      talle: 42,
      stock_actual: 0,
      search: 'Air',
    });

    // 3. ASSERT: skip = 10, take = 10, lastPage = 4
    expect(resultado.meta.page).toBe(2);
    expect(resultado.meta.total).toBe(35);
    expect(resultado.meta.lastPage).toBe(4);
    expect(mockPrismaService.inventario_talles.findMany).toHaveBeenCalledWith({
      where: {
        talle: 42,
        stock_actual: 0,
        modelos_zapatos: {
          id_marca: 1,
          id_categoria: 2,
          nombre_modelo: { contains: 'Air' },
        },
      },
      skip: 10,
      take: 10,
      orderBy: [{ id_modelo: 'asc' }, { talle: 'asc' }],
      include: expect.any(Object),
    });
  });

  it('debería filtrar por rango de stock (stockMin y stockMax) y rechazar si stockMin > stockMax', async () => {
    mockPrismaService.inventario_talles.count.mockResolvedValue(2);
    mockPrismaService.inventario_talles.findMany.mockResolvedValue([]);

    await service.findAll({ stockMin: 1, stockMax: 6 });

    expect(mockPrismaService.inventario_talles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          stock_actual: { gte: 1, lte: 6 },
        },
      }),
    );

    await expect(service.findAll({ stockMin: 10, stockMax: 2 })).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.findAll({ stockMin: 10, stockMax: 2 })).rejects.toThrow(
      'stockMin no puede ser mayor que stockMax',
    );
  });
});

