import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStockDto } from './dto/create-stock.dto.js';
import { FilterStockDto } from './dto/filter-stock.dto.js';

const RELACIONES_STOCK = {
  modelos_zapatos: {
    include: {
      marcas: true,
      categorias: true,
    },
  },
} as const;

@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────────────────────────────────────────────────────────────────────
  // Crear un nuevo registro de inventario (talle y stock de un modelo de zapato)
  // 1. Valida existencia del zapato (NotFoundException)
  // 2. Valida que el zapato y sus 3 banderas estén activos (BadRequestException si alguno está inactivo)
  // 3. Atrapa P2002 (violación de unicidad [id_modelo, talle])
  // 4. Atrapa P2003 (violación de FK cuando el modelo de zapato no existe)
  // ───────────────────────────────────────────────────────────────────────────
  async create(createStockDto: CreateStockDto) {
    // 1. Verificamos la existencia y estado activo del zapato
    const zapato = await this.prisma.modelos_zapatos.findUnique({
      where: { id_modelo: createStockDto.id_modelo },
    });

    if (!zapato) {
      throw new NotFoundException('El modelo de zapato no existe');
    }

    // REGLA DE NEGOCIO: Bloqueamos el ingreso de mercadería nueva si el modelo está inactivo/discontinuado,
    // o si su marca o categoría asociada fueron dadas de baja (las 3 banderas deben ser true).
    // (El stock preexistente sí se mantiene en la base de datos para poder vender el remanente físico).
    if (!zapato.activo || zapato.marca_activa === false || zapato.categoria_activa === false) {
      throw new BadRequestException(
        'No se pueden registrar nuevos talles en un modelo inactivo',
      );
    }

    try {
      return await this.prisma.inventario_talles.create({
        data: {
          id_modelo: createStockDto.id_modelo,
          talle: createStockDto.talle,
          stock_actual: 0,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException(
            'Este zapato ya tiene este talle registrado',
          );
        }
        if (error.code === 'P2003') {
          throw new NotFoundException('El modelo de zapato no existe');
        }
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Obtener registros de inventario con paginación y filtros relacionales en BD
  // ───────────────────────────────────────────────────────────────────────────
  async findAll(filtros: FilterStockDto = new FilterStockDto()) {
    const {
      page = 1,
      limit = 20,
      id_marca,
      marca,
      id_categoria,
      categoria,
      id_modelo,
      search,
      talle,
      stock_actual,
      stockMin,
      stockMax,
    } = filtros;
    const skip = (page - 1) * limit;

    if (stockMin !== undefined && stockMax !== undefined && stockMin > stockMax) {
      throw new BadRequestException('stockMin no puede ser mayor que stockMax');
    }

    const filtroModelo: Prisma.modelos_zapatosWhereInput = {
      ...(id_marca !== undefined && { id_marca }),
      ...(id_categoria !== undefined && { id_categoria }),
      ...(search && { nombre_modelo: { contains: search } }),
      ...(marca && id_marca === undefined && { marcas: { nombre_marca: { contains: marca } } }),
      ...(categoria && id_categoria === undefined && { categorias: { nombre_categoria: { contains: categoria } } }),
    };

    const tieneRangoStock = stockMin !== undefined || stockMax !== undefined;

    const where: Prisma.inventario_tallesWhereInput = {
      ...(id_modelo !== undefined && { id_modelo }),
      ...(talle !== undefined && { talle }),
      ...(stock_actual !== undefined
        ? { stock_actual }
        : tieneRangoStock && {
            stock_actual: {
              ...(stockMin !== undefined && { gte: stockMin }),
              ...(stockMax !== undefined && { lte: stockMax }),
            },
          }),
      ...(Object.keys(filtroModelo).length > 0 && { modelos_zapatos: filtroModelo }),
    };

    const [total, data] = await Promise.all([
      this.prisma.inventario_talles.count({ where }),
      this.prisma.inventario_talles.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ id_modelo: 'asc' }, { talle: 'asc' }],
        include: RELACIONES_STOCK,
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
  // Buscar un registro de inventario por su ID único (id_inventario)
  // ───────────────────────────────────────────────────────────────────────────
  async findOne(id: number) {
    const stock = await this.prisma.inventario_talles.findUnique({
      where: { id_inventario: id },
    });

    if (!stock) {
      throw new NotFoundException(
        `El registro de inventario con id ${id} no fue encontrado`,
      );
    }

    return stock;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Borrado físico blindado (Safe Hard Delete) en un único round-trip sin TOCTOU
  // Delega la verificación de integridad a la restricción ON DELETE RESTRICT de
  // movimientos_stock en MySQL:
  //   - P2025 → NotFoundException (404) si el registro no existe.
  //   - P2003 → ConflictException (409) si ya posee movimientos históricos.
  // ───────────────────────────────────────────────────────────────────────────
  async remove(id: number) {
    try {
      return await this.prisma.inventario_talles.delete({
        where: { id_inventario: id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(
            `El registro de inventario con id ${id} no fue encontrado`,
          );
        }
        if (error.code === 'P2003') {
          throw new ConflictException(
            'No se puede eliminar el talle porque ya posee movimientos de stock en el historial de auditoría',
          );
        }
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Consulta de talles y stock disponibles por modelo de calzado (ordenados por talle)
  // Valida que el modelo exista en la BD (404 si id_modelo es inexistente)
  // ───────────────────────────────────────────────────────────────────────────
  async findByModelo(id_modelo: number) {
    const zapato = await this.prisma.modelos_zapatos.findUnique({
      where: { id_modelo },
      select: { id_modelo: true },
    });

    if (!zapato) {
      throw new NotFoundException('El modelo de zapato no existe');
    }

    return this.prisma.inventario_talles.findMany({
      where: { id_modelo },
      orderBy: { talle: 'asc' },
      include: RELACIONES_STOCK,
    });
  }
}
