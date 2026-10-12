import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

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
  // Obtener todas las categorías registradas
  // ───────────────────────────────────────────────────────────────────────────
  async findAll() {
    return this.prisma.categorias.findMany();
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
  // Actualizar una categoría
  // ───────────────────────────────────────────────────────────────────────────
  async update(id: number, updateCategoriaDto: UpdateCategoriaDto) {
    await this.findOne(id);

    try {
      return await this.prisma.categorias.update({
        where: { id_categoria: id },
        data: updateCategoriaDto,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `La categoría "${updateCategoriaDto.nombre_categoria}" ya existe`,
        );
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Eliminación física (Hard Delete) (borra las filas en la base de datos)
  // Atrapa P2003 (Foreign Key Constraint) si tiene zapatos asociados en inventario
  // ───────────────────────────────────────────────────────────────────────────
  async remove(id: number) {
    await this.findOne(id);

    try {
      return await this.prisma.categorias.delete({
        where: { id_categoria: id },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'No se puede borrar la categoría porque tiene zapatos asociados en el inventario',
        );
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Inactivar (borrado lógico masivo) de todos los modelos de zapatos de esta categoría
  // ───────────────────────────────────────────────────────────────────────────
  async inactivarZapatos(id: number) {
    // 1. Verificamos que la categoría exista (si no, findOne arroja 404)
    await this.findOne(id);


    // REGLA DE NEGOCIO: Se inactiva el zapato del catálogo web, pero de forma intencional 
    // NO se pone en cero la tabla 'inventario_talles'(stock). Las cajas físicas que ya 
    // existen en el depósito deben seguir disponibles para venderse hasta agotar stock.

    // 2. Pasamos a false el campo activo de todos los zapatos asociados
    const resultado = await this.prisma.modelos_zapatos.updateMany({
      where: { id_categoria: id },
      data: { activo: false },
    });

    return {
      message: `Zapatos asociados a la categoría con id ${id} inactivados con éxito`,
      zapatosInactivados: resultado.count,
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Activar (reactivación masiva) de todos los modelos de zapatos de esta categoría
  // ───────────────────────────────────────────────────────────────────────────
  async activarZapatos(id: number) {
    // 1. Verificamos que la categoría exista (si no, findOne arroja 404)
    await this.findOne(id);

    // 2. Pasamos a true el campo activo de todos los zapatos asociados
    const resultado = await this.prisma.modelos_zapatos.updateMany({
      where: { id_categoria: id },
      data: { activo: true },
    });

    return {
      message: `Zapatos asociados a la categoría con id ${id} reactivados con éxito`,
      zapatosReactivados: resultado.count,
    };
  }
}

