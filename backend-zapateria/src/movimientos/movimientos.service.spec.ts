import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { movimientos_stock_tipo } from '@prisma/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MovimientosService } from './movimientos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMovimientoDto } from './dto/create-movimiento.dto.js';

describe('MovimientosService', () => {
  let service: MovimientosService;

  const mockTx = {
    inventario_talles: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    movimientos_stock: {
      create: vi.fn(),
    },
  };

  const mockPrismaService = {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<any>) => {
      return cb(mockTx);
    }),
    movimientos_stock: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
    },
    inventario_talles: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MovimientosService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<MovimientosService>(MovimientosService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('debería estar definido el servicio', () => {
    expect(service).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // create()
  // ───────────────────────────────────────────────────────────────────────────
  describe('create', () => {
    it('debería registrar un INGRESO e incrementar el stock en la transacción', async () => {
      const dto: CreateMovimientoDto = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.INGRESO,
        cantidad: 10,
        observacion: 'Llegada de mercadería',
      };

      const inventarioMock = { id_inventario: 1, stock_actual: 5 };
      const nuevoMovimientoMock = {
        id_movimiento: 100,
        id_inventario: 1,
        tipo: movimientos_stock_tipo.INGRESO,
        cantidad: 10,
        observacion: 'Llegada de mercadería',
        fecha_hora: new Date(),
      };

      mockTx.inventario_talles.findUnique.mockResolvedValue(inventarioMock);
      mockTx.movimientos_stock.create.mockResolvedValue(nuevoMovimientoMock);
      mockTx.inventario_talles.update.mockResolvedValue({
        id_inventario: 1,
        stock_actual: 15,
      });

      const resultado = await service.create(dto);

      expect(resultado).toEqual(nuevoMovimientoMock);
      expect(mockTx.inventario_talles.findUnique).toHaveBeenCalledWith({
        where: { id_inventario: 1 },
      });
      expect(mockTx.movimientos_stock.create).toHaveBeenCalledWith({
        data: dto,
      });
      expect(mockTx.inventario_talles.update).toHaveBeenCalledWith({
        where: { id_inventario: 1 },
        data: { stock_actual: { increment: 10 } },
      });
    });

    it('debería registrar una SALIDA y decrementar el stock cuando hay stock suficiente', async () => {
      const dto: CreateMovimientoDto = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.SALIDA,
        cantidad: 3,
        observacion: 'Venta por mostrador',
      };

      const inventarioMock = { id_inventario: 1, stock_actual: 10 };
      const nuevoMovimientoMock = {
        id_movimiento: 101,
        id_inventario: dto.id_inventario,
        tipo: dto.tipo,
        cantidad: dto.cantidad,
        observacion: dto.observacion,
        fecha_hora: new Date(),
      };

      mockTx.inventario_talles.findUnique.mockResolvedValue(inventarioMock);
      mockTx.movimientos_stock.create.mockResolvedValue(nuevoMovimientoMock);
      mockTx.inventario_talles.update.mockResolvedValue({
        id_inventario: 1,
        stock_actual: 7,
      });

      const resultado = await service.create(dto);

      expect(resultado).toEqual(nuevoMovimientoMock);
      expect(mockTx.inventario_talles.update).toHaveBeenCalledWith({
        where: { id_inventario: 1 },
        data: { stock_actual: { decrement: 3 } },
      });
    });

    it('debería lanzar BadRequestException si una SALIDA supera el stock_actual', async () => {
      const dto: CreateMovimientoDto = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.SALIDA,
        cantidad: 20,
      };

      const inventarioMock = { id_inventario: 1, stock_actual: 5 };
      mockTx.inventario_talles.findUnique.mockResolvedValue(inventarioMock);

      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
      expect(mockTx.movimientos_stock.create).not.toHaveBeenCalled();
      expect(mockTx.inventario_talles.update).not.toHaveBeenCalled();
    });

    it('debería lanzar NotFoundException si el inventario_talle no existe', async () => {
      const dto: CreateMovimientoDto = {
        id_inventario: 999,
        tipo: movimientos_stock_tipo.INGRESO,
        cantidad: 5,
      };

      mockTx.inventario_talles.findUnique.mockResolvedValue(null);

      await expect(service.create(dto)).rejects.toThrow(NotFoundException);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // findAll() y findOne()
  // ───────────────────────────────────────────────────────────────────────────
  describe('findAll', () => {
    it('debería retornar el listado de movimientos ordenados descendentemente', async () => {
      const movimientosMock = [
        { id_movimiento: 2, tipo: movimientos_stock_tipo.SALIDA, cantidad: 1 },
        { id_movimiento: 1, tipo: movimientos_stock_tipo.INGRESO, cantidad: 5 },
      ];
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue(movimientosMock);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(2);

      const resultado = await service.findAll();
      expect(resultado.data).toEqual(movimientosMock);
      expect(resultado.meta.total).toBe(2);
      expect(resultado.meta.lastPage).toBe(1);
      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalled();
    });

    it('debería filtrar movimientos por rango de fechas (fechaDesde y fechaHasta)', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      await service.findAll({
        fechaDesde: '2026-10-01',
        fechaHasta: '2026-10-15',
      });

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            fecha_hora: expect.objectContaining({
              gte: new Date('2026-10-01'),
            }),
          }),
        }),
      );
    });

    it('debería filtrar movimientos por tipo (INGRESO)', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      await service.findAll({
        tipo: movimientos_stock_tipo.INGRESO,
      });

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tipo: movimientos_stock_tipo.INGRESO,
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('debería retornar un movimiento si existe', async () => {
      const movimientoMock = { id_movimiento: 1, cantidad: 5 };
      mockPrismaService.movimientos_stock.findUnique.mockResolvedValue(movimientoMock);

      const resultado = await service.findOne(1);
      expect(resultado).toEqual(movimientoMock);
    });

    it('debería lanzar NotFoundException si el movimiento no existe', async () => {
      mockPrismaService.movimientos_stock.findUnique.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // Filtros 
  // ───────────────────────────────────────────────────────────────────────────
  describe('filtros relacionales', () => {
    it('findByInventario debería filtrar por id_inventario', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      await service.findByInventario(5);

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id_inventario: 5 },
        }),
      );
    });

    it('findByModelo debería filtrar cruzando inventario_talles.id_modelo', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      await service.findByModelo(3);

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            inventario_talles: {
              id_modelo: 3,
            },
          },
        }),
      );
    });

    it('findByMarca debería filtrar cruzando modelos_zapatos.id_marca', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      await service.findByMarca(7);

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            inventario_talles: {
              modelos_zapatos: {
                id_marca: 7,
              },
            },
          },
        }),
      );
    });

    it('findByCategoria debería filtrar cruzando modelos_zapatos.id_categoria', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      await service.findByCategoria(9);

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            inventario_talles: {
              modelos_zapatos: {
                id_categoria: 9,
              },
            },
          },
        }),
      );
    });

    it('debería filtrar únicamente por fechaHasta expandiendo el fin del día a las 23:59:59.999', async () => {
      // 1. ARRANGE
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      // 2. ACT
      await service.findAll({ fechaHasta: '2026-10-31' });

      // 3. ASSERT: Verificamos que se haya calculado la fecha límite con lte
      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            fecha_hora: expect.objectContaining({
              lte: expect.any(Date),
            }),
          }),
        }),
      );
    });

    it('debería filtrar por tipo SALIDA correctamente', async () => {
      // 1. ARRANGE
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      // 2. ACT
      await service.findAll({ tipo: movimientos_stock_tipo.SALIDA });

      // 3. ASSERT
      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tipo: movimientos_stock_tipo.SALIDA,
          }),
        }),
      );
    });
  });
});
