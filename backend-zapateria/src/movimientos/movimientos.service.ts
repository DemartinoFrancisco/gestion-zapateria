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
  // Registrar movimiento de stock (TRANSACCIÓN ATÓMICA, libre de race conditions)
  //
  // SALIDA: la validación de stock y el descuento ocurren en UNA sola sentencia SQL
  //   UPDATE inventario_talles SET stock_actual = stock_actual - ? WHERE id_inventario = ? AND stock_actual >= ?
  // InnoDB toma el lock de la fila y re-evalúa el WHERE: si dos salidas llegan a la vez, la segunda
  // espera y ve el stock ya descontado (affected rows = 0 → "stock insuficiente").
  // Además la base tiene CHECK (stock_actual >= 0) como red de seguridad.
  //
  // INGRESO: se bloquea si el modelo está inactivo o su marca/categoría fueron dadas de baja
  // (misma regla que al registrar talles nuevos). Las SALIDAS siempre se permiten para vender el remanente.
  // ───────────────────────────────────────────────────────────────────────────
  async create(createMovimientoDto: CreateMovimientoDto) {
    const { id_inventario, tipo, cantidad, observacion } = createMovimientoDto;

    return this.prisma.$transaction(async (tx) => {
      if (tipo === movimientos_stock_tipo.INGRESO) {
        const inventario = await tx.inventario_talles.findUnique({
          where: { id_inventario },
          include: {
            modelos_zapatos: {
              select: { activo: true, marca_activa: true, categoria_activa: true },
            },
          },
        });

        if (!inventario) {
          throw new NotFoundException(
            `El registro de inventario con id ${id_inventario} no fue encontrado`,
          );
        }

        const modelo = inventario.modelos_zapatos;
        if (!modelo.activo || !modelo.marca_activa || !modelo.categoria_activa) {
          throw new BadRequestException(
            'No se pueden registrar ingresos de stock en un modelo inactivo',
          );
        }

        await tx.inventario_talles.update({
          where: { id_inventario },
          data: { stock_actual: { increment: cantidad } },
        });
      } else {
        const { count } = await tx.inventario_talles.updateMany({
          where: { id_inventario, stock_actual: { gte: cantidad } },
          data: { stock_actual: { decrement: cantidad } },
        });

        if (count === 0) {
          // Distinguimos "no existe" (404) de "stock insuficiente" (400)
          const inventario = await tx.inventario_talles.findUnique({
            where: { id_inventario },
            select: { stock_actual: true },
          });

          if (!inventario) {
            throw new NotFoundException(
              `El registro de inventario con id ${id_inventario} no fue encontrado`,
            );
          }

          throw new BadRequestException(
            `Stock insuficiente para realizar la salida. Stock actual: ${inventario.stock_actual}, cantidad solicitada: ${cantidad}`,
          );
        }
      }

      // Registro inmutable del movimiento (si algo falla arriba, la transacción revierte todo)
      return tx.movimientos_stock.create({
        data: { id_inventario, tipo, cantidad, observacion },
      });
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Listar movimientos de stock (auditoría ordenada por fecha desc) con paginación.
  // Filtros delegados a MySQL: fechaDesde, fechaHasta, tipo, id_marca, id_categoria,
  // id_modelo, id_inventario (reemplazan a los antiguos endpoints sin paginar /marca/:id, etc).
  // ───────────────────────────────────────────────────────────────────────────
  async findAll(filtros: FilterMovimientosDto = {}) {
    const {
      page = 1,
      limit = 20,
      search,
      fechaDesde,
      fechaHasta,
      tipo,
      id_marca,
      marca,
      id_categoria,
      categoria,
      id_modelo,
      id_inventario,
    } = filtros;
    const skip = (page - 1) * limit;

    const fechaDesdeDate = fechaDesde
      ? fechaDesde.length <= 10
        ? new Date(`${fechaDesde}T00:00:00.000`)
        : new Date(fechaDesde)
      : undefined;
    const fechaHastaDate = fechaHasta
      ? fechaHasta.length <= 10
        ? new Date(`${fechaHasta}T23:59:59.999`)
        : new Date(fechaHasta)
      : undefined;

    if (fechaDesdeDate && fechaHastaDate && fechaDesdeDate > fechaHastaDate) {
      throw new BadRequestException(
        'fechaDesde no puede ser posterior a fechaHasta',
      );
    }

    const filtroModelo = {
      ...(id_marca !== undefined && { id_marca }),
      ...(id_categoria !== undefined && { id_categoria }),
      ...(search && { nombre_modelo: { contains: search } }),
      ...(marca && id_marca === undefined && { marcas: { nombre_marca: { contains: marca } } }),
      ...(categoria && id_categoria === undefined && {
        categorias: { nombre_categoria: { contains: categoria } },
      }),
    };
    const tieneFiltroModelo = Object.keys(filtroModelo).length > 0;

    const where = {
      ...(tipo && { tipo }),
      ...(id_inventario !== undefined && { id_inventario }),
      ...((id_modelo !== undefined || tieneFiltroModelo) && {
        inventario_talles: {
          ...(id_modelo !== undefined && { id_modelo }),
          ...(tieneFiltroModelo && { modelos_zapatos: filtroModelo }),
        },
      }),
      ...((fechaDesdeDate || fechaHastaDate) && {
        fecha_hora: {
          ...(fechaDesdeDate && { gte: fechaDesdeDate }),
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
        // id_movimiento desempata movimientos con la misma fecha → paginación estable
        orderBy: [{ fecha_hora: 'desc' }, { id_movimiento: 'desc' }],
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
}
