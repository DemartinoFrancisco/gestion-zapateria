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
  // Obtener todas las categorías registradas con paginación
  // ───────────────────────────────────────────────────────────────────────────
  async findAll(paginacionDto: PaginacionDto = new PaginacionDto()) {
    const { page = 1, limit = 20 } = paginacionDto;
    const skip = (page - 1) * limit;

    const [total, data] = await Promise.all([
      this.prisma.categorias.count(),
      this.prisma.categorias.findMany({
        skip,
        take: limit,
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
  // Inactivar (borrado lógico masivo teniendo en cuenta las banderas jerárquicas) de todos los modelos de zapatos de esta categoría
  // ───────────────────────────────────────────────────────────────────────────
  async inactivarZapatos(id: number) {
    // 1. Verificamos que la categoría exista (si no, findOne arroja 404)
    await this.findOne(id);

    // REGLA DE NEGOCIO — BANDERAS JERÁRQUICAS:
    // Se actualiza ÚNICAMENTE la bandera `categoria_activa` (= false) y NO el campo
    // `activo` del zapato. Esto preserva la "memoria del estado individual":
    // si un zapato ya estaba discontinuado (activo: false) antes de que se
    // inactivara la categoría, al reactivar la categoría (categoria_activa: true)
    // ese zapato seguirá sin aparecer en el catálogo, porque su `activo` propio
    // sigue siendo false. Solo los zapatos que tenían activo: true se "resucitan"
    // correctamente.
    //
    // Un zapato es visible en catálogo únicamente si:
    //   activo == true  AND  marca_activa == true  AND  categoria_activa == true
    //
    // REGLA SECUNDARIA: Se inactiva el zapato del catálogo web, pero de forma
    // intencional NO se pone en cero la tabla 'inventario_talles'(stock). Las
    // cajas físicas que ya existen en el depósito deben seguir disponibles para
    // venderse hasta agotar stock.

    // 2. Marcamos la bandera heredada de categoría en false para todos los zapatos asociados
    const resultado = await this.prisma.modelos_zapatos.updateMany({
      where: { id_categoria: id },
      data: { categoria_activa: false },
    });

    return {
      message: `Zapatos asociados a la categoría con id ${id} inactivados con éxito`,
      zapatosInactivados: resultado.count,
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Activar (reactivación masiva teniendo en cuenta las banderas jerárquicas) de todos los modelos de zapatos de esta categoría
  // ───────────────────────────────────────────────────────────────────────────
  async activarZapatos(id: number) {
    // 1. Verificamos que la categoría exista (si no, findOne arroja 404)
    await this.findOne(id);

    // REGLA DE NEGOCIO — BANDERAS JERÁRQUICAS:
    // Se restaura ÚNICAMENTE la bandera `categoria_activa` (= true). El campo
    // `activo` individual de cada zapato NO se toca. De esta forma, si un zapato
    // fue discontinuado manualmente (activo: false) antes de la inactivación de la
    // categoría, al reactivar la categoría ese zapato individual permanecerá
    // inactivo, respetando la decisión puntual que se tomó sobre ese modelo.

    // 2. Restauramos la bandera heredada de categoría a true para todos los zapatos asociados
    const resultado = await this.prisma.modelos_zapatos.updateMany({
      where: { id_categoria: id },
      data: { categoria_activa: true },
    });

    return {
      message: `Zapatos asociados a la categoría con id ${id} reactivados con éxito`,
      zapatosReactivados: resultado.count,
    };
  }
}


