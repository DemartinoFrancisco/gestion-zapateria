import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateMarcaDto } from './dto/create-marca.dto.js';
import { UpdateMarcaDto } from './dto/update-marca.dto.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_MYSQL_INT = 2147483647;

@Injectable()
export class MarcasService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────────────────────────────────────────────────────────────────────
  // Crear una nueva marca
  // Atrapa el error P2002 (violación de clave unique en nombre_marca)
  // ───────────────────────────────────────────────────────────────────────────
  async create(createMarcaDto: CreateMarcaDto) {
    try {
      return await this.prisma.marcas.create({
        data: createMarcaDto,
      });
    } catch (error) {
      // P2002 = Unique constraint failed
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`La marca "${createMarcaDto.nombre_marca}" ya existe`);
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Obtener todas las marcas registradas con paginación y filtro server-side
  // Soporta búsqueda parcial por nombre_marca o coincidencia exacta por id_marca
  // ───────────────────────────────────────────────────────────────────────────
  async findAll(paginacionDto: PaginacionDto = new PaginacionDto()) {
    const { page = 1, limit = 20, search, activa } = paginacionDto;
    const skip = (page - 1) * limit;

    let where: Prisma.marcasWhereInput = {};
    if (search) {
      const esIdValido = /^\d+$/.test(search) && Number(search) > 0 && Number(search) <= MAX_MYSQL_INT;
      where = esIdValido
        ? {
            OR: [
              { nombre_marca: { contains: search } },
              { id_marca: Number(search) },
            ],
          }
        : { nombre_marca: { contains: search } };
    }
    if (activa !== undefined) {
      where.activa = activa;
    }

    const [total, data] = await Promise.all([
      this.prisma.marcas.count({ where }),
      this.prisma.marcas.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id_marca: 'asc' },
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
  // Buscar una marca específica por su ID
  // ───────────────────────────────────────────────────────────────────────────
  async findOne(id: number) {
    const marca = await this.prisma.marcas.findUnique({
      where: { id_marca: id },
    });

    if (!marca) {
      throw new NotFoundException(`La marca con id ${id} no fue encontrada`);
    }

    return marca;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Actualizar nombre de una marca en 1 sola consulta (P2025 -> 404, P2002 -> 409)
  // ───────────────────────────────────────────────────────────────────────────
  async update(id: number, updateMarcaDto: UpdateMarcaDto) {
    try {
      return await this.prisma.marcas.update({
        where: { id_marca: id },
        data: updateMarcaDto,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(`La marca con id ${id} no fue encontrada`);
        }
        if (error.code === 'P2002') {
          throw new ConflictException(`La marca "${updateMarcaDto.nombre_marca}" ya existe`);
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
      return await this.prisma.marcas.delete({
        where: { id_marca: id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(`La marca con id ${id} no fue encontrada`);
        }
        // P2003 = Foreign key constraint failed
        if (error.code === 'P2003') {
          throw new ConflictException('No se puede borrar la marca porque tiene zapatos asociados en el inventario');
        }
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Inactivar marca y propagar en cascada a todos sus modelos de zapatos
  // ───────────────────────────────────────────────────────────────────────────
  async inactivarZapatos(id: number) {
    // REGLA DE NEGOCIO — BANDERAS JERÁRQUICAS Y ESTADO PROPIO:
    // En una única transacción se marca `marcas.activa = false` (para que la
    // marca refleje su propio estado aunque aún no tenga modelos cargados) y se
    // actualiza ÚNICAMENTE la bandera `marca_activa` (= false) en modelos_zapatos,
    // sin tocar el campo `activo` individual del zapato. Esto preserva la
    // "memoria del estado individual": si un zapato ya estaba discontinuado
    // (activo: false) antes de inactivar la marca, al reactivarla seguirá oculto.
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
        await tx.marcas.update({
          where: { id_marca: id },
          data: { activa: false },
        });

        return tx.modelos_zapatos.updateMany({
          where: { id_marca: id, marca_activa: true },
          data: { marca_activa: false },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException(`La marca con id ${id} no fue encontrada`);
      }
      throw error;
    }

    return {
      message: `Zapatos asociados a la marca con id ${id} inactivados con éxito`,
      zapatosInactivados: resultado.count,
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Activar marca y restaurar en cascada la bandera de marca en sus zapatos
  // ───────────────────────────────────────────────────────────────────────────
  async activarZapatos(id: number) {
    // REGLA DE NEGOCIO — BANDERAS JERÁRQUICAS Y ESTADO PROPIO:
    // En una única transacción se restaura `marcas.activa = true` y ÚNICAMENTE
    // la bandera `marca_activa` (= true) en modelos_zapatos. El campo `activo`
    // individual de cada zapato NO se toca para respetar bajas puntuales previas.
    let resultado: { count: number };
    try {
      resultado = await this.prisma.$transaction(async (tx) => {
        await tx.marcas.update({
          where: { id_marca: id },
          data: { activa: true },
        });

        return tx.modelos_zapatos.updateMany({
          where: { id_marca: id, marca_activa: false },
          data: { marca_activa: true },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException(`La marca con id ${id} no fue encontrada`);
      }
      throw error;
    }

    return {
      message: `Zapatos asociados a la marca con id ${id} reactivados con éxito`,
      zapatosReactivados: resultado.count,
    };
  }
}
