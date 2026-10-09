import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma }                         from '@prisma/client';
import { CreateZapatoDto }               from './dto/create-zapato.dto.js';
import { UpdateZapatoDto }               from './dto/update-zapato.dto.js';
import { FilterZapatosDto }              from './dto/filter-zapatos.dto.js';
import { AjustarPreciosDto }             from './dto/ajustar-precios.dto.js';
import { PrismaService }                 from '../prisma/prisma.service.js';

@Injectable()
export class ZapatosService {
  // Inyectamos el PrismaService para poder hablar con la base de datos
  constructor(private prisma: PrismaService) {}

  async create(createZapatoDto: CreateZapatoDto) {
    try {
      return await this.prisma.modelos_zapatos.create({
        data: createZapatoDto,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`El modelo "${createZapatoDto.nombre_modelo}" ya existe`);
      }
      throw error;
    }
  }

  async findAll(filtros: FilterZapatosDto = {}) {
    const { marca, categoria, activo, precioMin, precioMax } = filtros;

    return this.prisma.modelos_zapatos.findMany({
      where: {
        // ── Estado activo/inactivo ─────────────────────────────────────────
        // Si el filtro no viene, por defecto solo traemos los activos.
        activo: activo !== undefined ? activo : true,

        // ── Rango de precios ──────────────────────────────────────────────
        // Usamos gte (>=) y lte (<=). Si solo viene uno de los dos,
        // Prisma aplica solo esa condición. Si no viene ninguno, esta clave
        // queda como objeto vacío y Prisma la ignora automáticamente.
        precio_lista: {
          ...(precioMin !== undefined && { gte: precioMin }),
          ...(precioMax !== undefined && { lte: precioMax }),
        },

        // ── Filtro por nombre de marca (texto parcial(con escribir una parte ya muestra resultados)) ──
        ...(marca && {  // ← entrá a la tabla marcas
          marcas: {
            // MySQL es case-insensitive por defecto → "nike", "Nike" y "NIKE" devuelven los mismos resultados
            nombre_marca: { contains: marca },
          },
        }),

        // ── Filtro por nombre de categoría (texto parcial) ────────────────
        // Igual que marca, navegamos a la tabla "categorias".
        ...(categoria && {
          categorias: {
            // MySQL es case-insensitive por defecto → "running", "Running" y "RUNNING" devuelven los mismos resultados
            nombre_categoria: { contains: categoria },
          },
        }),
      },

      // Incluimos los datos de marca y categoría en la respuesta para
      // que el frontend pueda mostrar los nombres sin hacer peticiones extra.
      include: {
        marcas:     { select: { nombre_marca:     true } },
        categorias: { select: { nombre_categoria: true } },
      },
    });
  }

  async findOne(id: number) {
    // 1. Busca el zapato asegurándose de que NO esté "borrado" (activo: true)
    const zapato = await this.prisma.modelos_zapatos.findFirst({
      where: { 
        id_modelo: id,
        activo: true
      },
    });

    // 2. Si Prisma devuelve null (porque no existe o porque activo es false), tira el 404
    if (!zapato) {
      throw new NotFoundException(`El zapato con id ${id} no fue encontrado`);
    }

    // 3. Si existe y está activo, lo devuelve normalmente
    return zapato;
  }

  async update(id: number, updateZapatoDto: UpdateZapatoDto) {
    // 1. Verificamos que el zapato exista físicamente en la BD (esté activo o inactivo)
    const zapato = await this.prisma.modelos_zapatos.findUnique({
      where: { id_modelo: id },
    });

    if (!zapato) {
      throw new NotFoundException(`El zapato con id ${id} no fue encontrado`);
    }

    // 2. Ejecutamos la actualización (incluyendo reactivación si enviaron activo: true)
    try {
      return await this.prisma.modelos_zapatos.update({
        where: { id_modelo: id },
        data: updateZapatoDto,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`El modelo "${updateZapatoDto.nombre_modelo}" ya existe`);
      }
      throw error;
    }
  }

  async remove(id: number) {
    // 1. Verificamos si existe
    await this.findOne(id);

    // 2. Si pasó la barrera anterior sin explotar, procedemos con el borrado lógico
    return this.prisma.modelos_zapatos.update({
      where: { id_modelo: id },
      data: { activo: false },
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ajuste masivo de precios (aumento o descuento porcentual)
  // Permite filtrar por nombre de marca, categoría y/o rango de precios
  // ───────────────────────────────────────────────────────────────────────────
  async ajustarPrecios(dto: AjustarPreciosDto) {
    const { porcentaje, marca, categoria, precioMin, precioMax } = dto;
    const factor = 1 + porcentaje / 100;

    // 1. Buscamos todos los zapatos activos que coincidan con los filtros
    const zapatosAfectados = await this.prisma.modelos_zapatos.findMany({
      where: {
        activo: true, // Solo modificamos zapatos activos
        precio_lista: {
          ...(precioMin !== undefined && { gte: precioMin }),
          ...(precioMax !== undefined && { lte: precioMax }),
        },
        ...(marca && {
          marcas: {
            nombre_marca: { contains: marca },
          },
        }),
        ...(categoria && {
          categorias: {
            nombre_categoria: { contains: categoria },
          },
        }),
      },
    });

    if (zapatosAfectados.length === 0) {
      return {
        message: 'No se encontraron zapatos activos que coincidan con los criterios seleccionados',
        zapatosModificados: 0,
      };
    }

    // 2. Preparamos las operaciones de actualización para cada zapato
    const operaciones = zapatosAfectados.map((zapato) => {
      // Convertimos el Decimal de Prisma a número para la operación matemática
      const precioActual = Number(zapato.precio_lista);
      const nuevoPrecio = Number((precioActual * factor).toFixed(2));

      return this.prisma.modelos_zapatos.update({
        where: { id_modelo: zapato.id_modelo },
        data: { precio_lista: nuevoPrecio },
      });
    });

    // 3. Ejecutamos todo atómicamente en una transacción
    await this.prisma.$transaction(operaciones);

    const signo = porcentaje > 0 ? '+' : '';
    return {
      message: `Precios ajustados con éxito (${signo}${porcentaje}%)`,
      zapatosModificados: zapatosAfectados.length,
    };
  }
}
