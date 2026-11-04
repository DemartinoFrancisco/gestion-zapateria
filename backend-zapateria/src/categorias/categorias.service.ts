import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_MYSQL_INT = 2147483647;

@Injectable()
export class CategoriasService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────────────────────────────────────────────────────────────────────
  // Crear una nueva categoría
  // Atrapa el error P2002 (violación de clave unique en nombre_categoria)
  // ───────────────────────────────────────────────────────────────────────────
  async create(createCategoriaDto: CreateCategoriaDto) {
    try {
      return await this.prisma.categorias.create({
        data: createCategoriaDto,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `La categoría "${createCategoriaDto.nombre_categoria}" ya existe`,
        );
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Obtener todas las categorías registradas con paginación y filtro server-side
  // Soporta búsqueda parcial por nombre_categoria o coincidencia exacta por id_categoria
  // ───────────────────────────────────────────────────────────────────────────
  async findAll(paginacionDto: PaginacionDto = new PaginacionDto()) {
    const { page = 1, limit = 20, search, activa } = paginacionDto;
    const skip = (page - 1) * limit;

    let where: Prisma.categoriasWhereInput = {};
    if (search) {
      const esIdValido = /^\d+$/.test(search) && Number(search) > 0 && Number(search) <= MAX_MYSQL_INT;
      where = esIdValido
        ? {
            OR: [
              { nombre_categoria: { contains: search } },
              { id_categoria: Number(search) },
            ],
          }
        : { nombre_categoria: { contains: search } };
    }
    if (activa !== undefined) {
      where.activa = activa;
    }

    const [total, data] = await Promise.all([
      this.prisma.categorias.count({ where }),
      this.prisma.categorias.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id_categoria: 'asc' },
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
  // Buscar una categoría específica por su ID
  // ───────────────────────────────────────────────────────────────────────────
  async findOne(id: number) {
    const categoria = await this.prisma.categorias.findUnique({
      where: { id_categoria: id },
    });

    if (!categoria) {
      throw new NotFoundException(
        `La categoría con id ${id} no fue encontrada`,
      );
    }

    return categoria;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Actualizar una categoría en 1 sola consulta (P2025 -> 404, P2002 -> 409)
  // ───────────────────────────────────────────────────────────────────────────
  async update(id: number, updateCategoriaDto: UpdateCategoriaDto) {
    try {
      return await this.prisma.categorias.update({
        where: { id_categoria: id },
        data: updateCategoriaDto,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(
            `La categoría con id ${id} no fue encontrada`,
          );
        }
        if (error.code === 'P2002') {
          throw new ConflictException(
            `La categoría "${updateCategoriaDto.nombre_categoria}" ya existe`,
          );
        }
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Eliminación física (Hard Delete) en 1 sola consulta (P2025 -> 404, P2003 -> 409)
  // ───────────────────────────────────────────────────────────────────────────
  async remove(id: number) {
    try {
      return await this.prisma.categorias.delete({
        where: { id_categoria: id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(
            `La categoría con id ${id} no fue encontrada`,
          );
        }
        if (error.code === 'P2003') {
          throw new ConflictException(
            'No se puede borrar la categoría porque tiene zapatos asociados en el inventario',
          );
        }
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Inactivar categoría y propagar en cascada a todos sus modelos de zapatos
  // ───────────────────────────────────────────────────────────────────────────
  async inactivarZapatos(id: number) {
    // REGLA DE NEGOCIO — BANDERAS JERÁRQUICAS Y ESTADO PROPIO:
    // En una única transacción se marca `categorias.activa = false` y se actualiza
    // ÚNICAMENTE la bandera `categoria_activa` (= false) en modelos_zapatos, sin
    // tocar el campo `activo` individual del zapato para preservar su memoria.
    //
    // Un zapato es visible en catálogo únicamente si:
    //   activo == true  AND  marca_activa == true  AND  categoria_activa == true
    //
    // REGLA SECUNDARIA: Se inactiva el zapato del catálogo web, pero de forma
    // intencional NO se pone en cero la tabla 'inventario_talles'(stock). Las
    // cajas físicas que ya existen en el depósito deben seguir disponibles para
    // venderse hasta agotar stock.
    let resultado: { count: number };
    try {
      resultado = await this.prisma.$transaction(async (tx) => {
        await tx.categorias.update({
          where: { id_categoria: id },
          data: { activa: false },
        });

        return tx.modelos_zapatos.updateMany({
          where: { id_categoria: id, categoria_activa: true },
          data: { categoria_activa: false },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(
          `La categoría con id ${id} no fue encontrada`,
        );
      }
      throw error;
    }

    return {
      message: `Zapatos asociados a la categoría con id ${id} inactivados con éxito`,
      zapatosInactivados: resultado.count,
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Activar categoría y restaurar en cascada la bandera en sus modelos de zapatos
  // ───────────────────────────────────────────────────────────────────────────
  async activarZapatos(id: number) {
    // REGLA DE NEGOCIO — BANDERAS JERÁRQUICAS Y ESTADO PROPIO:
    // En una única transacción se restaura `categorias.activa = true` y ÚNICAMENTE
    // la bandera `categoria_activa` (= true) en modelos_zapatos, sin sobrescribir
    // el campo `activo` individual de cada zapato.
    let resultado: { count: number };
    try {
      resultado = await this.prisma.$transaction(async (tx) => {
        await tx.categorias.update({
          where: { id_categoria: id },
          data: { activa: true },
        });

        return tx.modelos_zapatos.updateMany({
          where: { id_categoria: id, categoria_activa: false },
          data: { categoria_activa: true },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(
          `La categoría con id ${id} no fue encontrada`,
        );
      }
      throw error;
    }

    return {
      message: `Zapatos asociados a la categoría con id ${id} reactivados con éxito`,
      zapatosReactivados: resultado.count,
    };
  }
}
