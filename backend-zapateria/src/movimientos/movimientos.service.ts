import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { movimientos_stock_tipo } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMovimientoDto } from './dto/create-movimiento.dto.js';
import { FilterMovimientosDto } from './dto/filter-movimientos.dto.js';

// Inclusión estándar de relaciones para enriquecer el historial de auditoría(muestra más datos sobre el movimiento, como el talle, modelo, precio, etc)
const RELACIONES_MOVIMIENTO = {
  inventario_talles: {
    include: {
      modelos_zapatos: {
        include: {
          marcas: true,
          categorias: true,
        },
      },
    },
  },
} as const;

@Injectable()
export class MovimientosService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────────────────────────────────────────────────────────────────────
  // Registrar movimiento de stock
  // 1. Busca el registro de inventario (talle).
  // 2. Si es SALIDA, valida que la cantidad no supere stock_actual (BadRequestException).
  // 3. crea registro en movimientos_stock y actualiza stock_actual.
  // ───────────────────────────────────────────────────────────────────────────
  async create(createMovimientoDto: CreateMovimientoDto) {
    const { id_inventario, tipo, cantidad, observacion } = createMovimientoDto;

    return this.prisma.$transaction(async (tx) => {
      // 1. Buscar el talle en inventario_talles
      const inventario = await tx.inventario_talles.findUnique({
        where: { id_inventario },
      });

      if (!inventario) {
        throw new NotFoundException(
          `El registro de inventario con id ${id_inventario} no fue encontrado`,
        );
      }

      // 2. Si es SALIDA, validar stock disponible
      if (
        tipo === movimientos_stock_tipo.SALIDA &&
        cantidad > inventario.stock_actual
      ) {
        throw new BadRequestException(
          `Stock insuficiente para realizar la salida. Stock actual: ${inventario.stock_actual}, cantidad solicitada: ${cantidad}`,
        );
      }

      // 3. Crear el registro inmutable en movimientos_stock
      const nuevoMovimiento = await tx.movimientos_stock.create({
        data: {
          id_inventario,
          tipo,
          cantidad,
          observacion,
        },
      });

      // 4. Actualización matemática de stock_actual
      await tx.inventario_talles.update({
        where: { id_inventario },
        data: {
          stock_actual:
            tipo === movimientos_stock_tipo.INGRESO
              ? { increment: cantidad }
              : { decrement: cantidad },
        },
      });

      return nuevoMovimiento;
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Listar todos los movimientos de stock (Auditoría completa ordenada por fecha)
  // Soporta filtros: fechaDesde, fechaHasta, tipo y paginación (page, limit)
  // ───────────────────────────────────────────────────────────────────────────
  async findAll(filtros: FilterMovimientosDto = {}) {
    const { page = 1, limit = 20, fechaDesde, fechaHasta, tipo } = filtros;
    const skip = (page - 1) * limit;

    let fechaHastaDate: Date | undefined;
    if (fechaHasta) {
      fechaHastaDate = new Date(fechaHasta);
      // Si enviaron solo fecha (YYYY-MM-DD), expandimos hasta el último milisegundo del día
      if (fechaHasta.length <= 10) {
        fechaHastaDate.setUTCHours(23, 59, 59, 999);
      }
    }

    const where = {
      ...(tipo && { tipo }),
      ...((fechaDesde || fechaHastaDate) && {
        fecha_hora: {
          ...(fechaDesde && { gte: new Date(fechaDesde) }),
          ...(fechaHastaDate && { lte: fechaHastaDate }),
        },
      }),
    };

    const [total, data] = await Promise.all([
      this.prisma.movimientos_stock.count({ where }),
      this.prisma.movimientos_stock.findMany({
        skip,
        take: limit,
        where,
        orderBy: { fecha_hora: 'desc' },
        include: RELACIONES_MOVIMIENTO,
      }),
    ]);

    const lastPage = Math.ceil(total / limit) || 1;

    return {
      data,
      meta: {
        total,
        page,
        lastPage,
      },
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Buscar un movimiento por ID único (NotFoundException si no existe)
  // ───────────────────────────────────────────────────────────────────────────
  async findOne(id: number) {
    const movimiento = await this.prisma.movimientos_stock.findUnique({
      where: { id_movimiento: id },
      include: RELACIONES_MOVIMIENTO,
    });

    if (!movimiento) {
      throw new NotFoundException(
        `El movimiento de stock con id ${id} no fue encontrado`,
      );
    }

    return movimiento;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Filtro relacional: Movimientos por ID de Inventario (talle específico)
  // ───────────────────────────────────────────────────────────────────────────
  async findByInventario(idInventario: number) {
    return this.prisma.movimientos_stock.findMany({
      where: { id_inventario: idInventario },
      orderBy: { fecha_hora: 'desc' },
      include: RELACIONES_MOVIMIENTO,
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Filtro relacional: Movimientos por ID de Modelo de Zapato
  // Cruzando tabla: movimientos_stock -> inventario_talles (id_modelo)
  // ───────────────────────────────────────────────────────────────────────────
  async findByModelo(idModelo: number) {
    return this.prisma.movimientos_stock.findMany({
      where: {
        inventario_talles: {
          id_modelo: idModelo,
        },
      },
      orderBy: { fecha_hora: 'desc' },
      include: RELACIONES_MOVIMIENTO,
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Filtro relacional: Movimientos por ID de Marca
  // Cruzando tablas: movimientos_stock -> inventario_talles -> modelos_zapatos (id_marca)
  // ───────────────────────────────────────────────────────────────────────────
  async findByMarca(idMarca: number) {
    return this.prisma.movimientos_stock.findMany({
      where: {
        inventario_talles: {
          modelos_zapatos: {
            id_marca: idMarca,
          },
        },
      },
      orderBy: { fecha_hora: 'desc' },
      include: RELACIONES_MOVIMIENTO,
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Filtro relacional: Movimientos por ID de Categoría
  // Cruzando tablas: movimientos_stock -> inventario_talles -> modelos_zapatos (id_categoria)
  // ───────────────────────────────────────────────────────────────────────────
  async findByCategoria(idCategoria: number) {
    return this.prisma.movimientos_stock.findMany({
      where: {
        inventario_talles: {
          modelos_zapatos: {
            id_categoria: idCategoria,
          },
        },
      },
      orderBy: { fecha_hora: 'desc' },
      include: RELACIONES_MOVIMIENTO,
    });
  }
}
