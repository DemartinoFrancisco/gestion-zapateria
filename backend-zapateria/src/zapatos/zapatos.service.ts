import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateZapatoDto }               from './dto/create-zapato.dto.js';
import { UpdateZapatoDto }               from './dto/update-zapato.dto.js';
import { FilterZapatosDto }              from './dto/filter-zapatos.dto.js';
import { PrismaService }                 from '../prisma/prisma.service.js';

@Injectable()
export class ZapatosService {
  // Inyectamos el PrismaService para poder hablar con la base de datos
  constructor(private prisma: PrismaService) {}

  async create(createZapatoDto: CreateZapatoDto) {
    return this.prisma.modelos_zapatos.create({
      data: createZapatoDto,
    });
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
    return this.prisma.modelos_zapatos.update({
      where: { id_modelo: id },
      data: updateZapatoDto,
    });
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
}