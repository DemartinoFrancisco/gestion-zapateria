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
      updateMany: vi.fn(),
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
  };

  const modeloActivo = { activo: true, marca_activa: true, categoria_activa: true };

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
    vi.resetAllMocks();
    // resetAllMocks también limpia la implementación de $transaction: la restauramos
    mockPrismaService.$transaction.mockImplementation(async (cb: any) => cb(mockTx));
  });

  it('debería estar definido el servicio', () => {
    expect(service).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // create()
  // ───────────────────────────────────────────────────────────────────────────
  describe('create', () => {
    it('debería registrar un INGRESO e incrementar el stock en la transacción', async () => {
      const dto = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.INGRESO,
        cantidad: 10,
        observacion: 'Llegada de mercadería',
      };
      const nuevoMovimientoMock = { id_movimiento: 100, ...dto, fecha_hora: new Date() };

      mockTx.inventario_talles.findUnique.mockResolvedValue({
        id_inventario: 1,
        stock_actual: 5,
        modelos_zapatos: modeloActivo,
      });
      mockTx.inventario_talles.update.mockResolvedValue({});
      mockTx.movimientos_stock.create.mockResolvedValue(nuevoMovimientoMock);

      const resultado = await service.create(dto);

      expect(resultado).toEqual(nuevoMovimientoMock);
      expect(mockTx.inventario_talles.update).toHaveBeenCalledWith({
        where: { id_inventario: 1 },
        data: { stock_actual: { increment: 10 } },
      });
      expect(mockTx.movimientos_stock.create).toHaveBeenCalledWith({
        data: {
          id_inventario: 1,
          tipo: movimientos_stock_tipo.INGRESO,
          cantidad: 10,
          observacion: 'Llegada de mercadería',
        },
      });
      expect(mockTx.inventario_talles.updateMany).not.toHaveBeenCalled();
    });

    it('debería rechazar un INGRESO si el modelo (o su marca/categoría) está inactivo', async () => {
      const dto: CreateMovimientoDto = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.INGRESO,
        cantidad: 10,
      };

      for (const flags of [
        { ...modeloActivo, activo: false },
        { ...modeloActivo, marca_activa: false },
        { ...modeloActivo, categoria_activa: false },
      ]) {
        mockTx.inventario_talles.findUnique.mockResolvedValue({
          id_inventario: 1,
          stock_actual: 5,
          modelos_zapatos: flags,
        });
        await expect(service.create(dto)).rejects.toThrow(BadRequestException);
      }

      expect(mockTx.inventario_talles.update).not.toHaveBeenCalled();
      expect(mockTx.movimientos_stock.create).not.toHaveBeenCalled();
    });

    it('debería lanzar NotFoundException si el INGRESO apunta a un inventario inexistente', async () => {
      mockTx.inventario_talles.findUnique.mockResolvedValue(null);

      await expect(
        service.create({ id_inventario: 999, tipo: movimientos_stock_tipo.INGRESO, cantidad: 5 }),
      ).rejects.toThrow(NotFoundException);
      expect(mockTx.movimientos_stock.create).not.toHaveBeenCalled();
    });

    it('debería registrar una SALIDA con UN solo UPDATE condicional (stock_actual >= cantidad)', async () => {
      const dto = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.SALIDA,
        cantidad: 3,
        observacion: 'Venta por mostrador',
      };
      const nuevoMovimientoMock = { id_movimiento: 101, ...dto, fecha_hora: new Date() };

      mockTx.inventario_talles.updateMany.mockResolvedValue({ count: 1 });
      mockTx.movimientos_stock.create.mockResolvedValue(nuevoMovimientoMock);

      const resultado = await service.create(dto);

      expect(resultado).toEqual(nuevoMovimientoMock);
      // La validación y el descuento viajan juntos en la MISMA sentencia (atómico)
      expect(mockTx.inventario_talles.updateMany).toHaveBeenCalledWith({
        where: { id_inventario: 1, stock_actual: { gte: 3 } },
        data: { stock_actual: { decrement: 3 } },
      });
      // No hay lectura previa del stock (eliminada la ventana de race condition)
      expect(mockTx.inventario_talles.findUnique).not.toHaveBeenCalled();
    });

    it('debería lanzar BadRequestException (sin crear movimiento) si el UPDATE condicional no afecta filas por stock insuficiente', async () => {
      mockTx.inventario_talles.updateMany.mockResolvedValue({ count: 0 });
      mockTx.inventario_talles.findUnique.mockResolvedValue({ stock_actual: 5 });

      await expect(
        service.create({ id_inventario: 1, tipo: movimientos_stock_tipo.SALIDA, cantidad: 20 }),
      ).rejects.toThrow(/Stock actual: 5, cantidad solicitada: 20/);
      expect(mockTx.movimientos_stock.create).not.toHaveBeenCalled();
    });

    it('debería lanzar NotFoundException si la SALIDA apunta a un inventario inexistente', async () => {
      mockTx.inventario_talles.updateMany.mockResolvedValue({ count: 0 });
      mockTx.inventario_talles.findUnique.mockResolvedValue(null);

      await expect(
        service.create({ id_inventario: 999, tipo: movimientos_stock_tipo.SALIDA, cantidad: 1 }),
      ).rejects.toThrow(NotFoundException);
      expect(mockTx.movimientos_stock.create).not.toHaveBeenCalled();
    });

    it('simula 8 SALIDAS concurrentes: solo las que el UPDATE condicional acepta crean movimiento', async () => {
      // La base (stock 5) acepta una única salida de 5: emulamos su comportamiento atómico
      let stock = 5;
      mockTx.inventario_talles.updateMany.mockImplementation(async ({ where, data }: any) => {
        if (stock >= where.stock_actual.gte) {
          stock -= data.stock_actual.decrement;
          return { count: 1 };
        }
        return { count: 0 };
      });
      mockTx.inventario_talles.findUnique.mockImplementation(async () => ({ stock_actual: stock }));
      mockTx.movimientos_stock.create.mockResolvedValue({ id_movimiento: 1 });

      const resultados = await Promise.allSettled(
        Array.from({ length: 8 }, () =>
          service.create({ id_inventario: 1, tipo: movimientos_stock_tipo.SALIDA, cantidad: 5 }),
        ),
      );

      expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(resultados.filter((r) => r.status === 'rejected')).toHaveLength(7);
      expect(stock).toBe(0);
      expect(mockTx.movimientos_stock.create).toHaveBeenCalledTimes(1);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // findAll() y findOne()
  // ───────────────────────────────────────────────────────────────────────────
  describe('findAll', () => {
    it('debería retornar el listado de movimientos con meta y orden determinístico', async () => {
      const movimientosMock = [
        { id_movimiento: 2, tipo: movimientos_stock_tipo.SALIDA, cantidad: 1 },
        { id_movimiento: 1, tipo: movimientos_stock_tipo.INGRESO, cantidad: 5 },
      ];
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue(movimientosMock);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(2);

      const resultado = await service.findAll();
      expect(resultado.data).toEqual(movimientosMock);
      expect(resultado.meta).toEqual({ total: 2, page: 1, lastPage: 1 });
      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ fecha_hora: 'desc' }, { id_movimiento: 'desc' }],
        }),
      );
    });

    it('debería filtrar movimientos por rango de fechas (fechaDesde y fechaHasta)', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      await service.findAll({ fechaDesde: '2026-10-01', fechaHasta: '2026-10-15' });

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            fecha_hora: {
              gte: new Date('2026-10-01T00:00:00.000'),
              lte: new Date('2026-10-15T23:59:59.999'),
            },
          },
        }),
      );
    });

    it('debería rechazar con BadRequestException si fechaDesde es posterior a fechaHasta', async () => {
      await expect(
        service.findAll({ fechaDesde: '2026-10-20', fechaHasta: '2026-10-01' }),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrismaService.movimientos_stock.findMany).not.toHaveBeenCalled();
    });

    it('debería filtrar únicamente por fechaHasta expandiendo el fin del día a las 23:59:59.999', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      await service.findAll({ fechaHasta: '2026-10-31' });

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { fecha_hora: { lte: new Date('2026-10-31T23:59:59.999') } },
        }),
      );
    });

    it.each([movimientos_stock_tipo.INGRESO, movimientos_stock_tipo.SALIDA])(
      'debería filtrar por tipo %s',
      async (tipo) => {
        mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
        mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

        await service.findAll({ tipo });

        expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
          expect.objectContaining({ where: { tipo } }),
        );
      },
    );

    it('debería filtrar por id_inventario directamente sobre movimientos_stock', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      await service.findAll({ id_inventario: 5 });

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id_inventario: 5 } }),
      );
    });

    it('debería filtrar por id_modelo cruzando inventario_talles', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      await service.findAll({ id_modelo: 3 });

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { inventario_talles: { id_modelo: 3 } } }),
      );
    });

    it('debería filtrar por id_marca e id_categoria cruzando modelos_zapatos', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(0);

      await service.findAll({ id_marca: 7, id_categoria: 9 });

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            inventario_talles: { modelos_zapatos: { id_marca: 7, id_categoria: 9 } },
          },
        }),
      );
    });

    it('debería combinar todos los filtros y paginar con skip/take', async () => {
      mockPrismaService.movimientos_stock.findMany.mockResolvedValue([]);
      mockPrismaService.movimientos_stock.count.mockResolvedValue(45);

      const resultado = await service.findAll({
        page: 3,
        limit: 10,
        tipo: movimientos_stock_tipo.SALIDA,
        id_marca: 1,
        id_modelo: 2,
      });

      expect(mockPrismaService.movimientos_stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
          where: {
            tipo: movimientos_stock_tipo.SALIDA,
            inventario_talles: { id_modelo: 2, modelos_zapatos: { id_marca: 1 } },
          },
        }),
      );
      expect(resultado.meta).toEqual({ total: 45, page: 3, lastPage: 5 });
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
});
