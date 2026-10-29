import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Prisma }                         from '@prisma/client';
import { CreateZapatoDto }               from './dto/create-zapato.dto.js';
import { UpdateZapatoDto }               from './dto/update-zapato.dto.js';
import { FilterZapatosDto }              from './dto/filter-zapatos.dto.js';
import { AjustarPreciosDto }             from './dto/ajustar-precios.dto.js';
import { PrismaService }                 from '../prisma/prisma.service.js';

@Injectable()
export class ZapatosService {
  // Inyectamos el PrismaService para poder hablar con la base de datos
  constructor(private readonly prisma: PrismaService) {}

  async create(createZapatoDto: CreateZapatoDto) {
    try {
      return await this.prisma.modelos_zapatos.create({
        data: createZapatoDto,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Ya existe un modelo llamado "${createZapatoDto.nombre_modelo}" para esa marca`);
      }
      throw error;
    }
  }

  async findAll(filtros: FilterZapatosDto = {}) {
    const { marca, categoria, id_marca, id_categoria, search, activo, precioMin, precioMax, page = 1, limit = 20 } = filtros;
    const skip = (page - 1) * limit;

    const where = {
      // ── Triple condición de visibilidad en catálogo web ────────────────
      // REGLA DE NEGOCIO — banderas:
      // Un zapato solo se considera visible si cumple simultáneamente:
      //   1. activo == true          → el zapato NO fue discontinuado individualmente
      //   2. marca_activa == true    → la marca padre NO está inactiva
      //   3. categoria_activa == true → la categoría padre NO está inactiva
      //
      // Esto garantiza que al reactivar una marca o categoría no se "resuciten"
      // modelos que habían sido discontinuados de forma individual con anterioridad.
      
      // ── Filtro por estado activo/inactivo (opcional) ───────────────────
      // Si filtros.activo está definido (true o false), se filtra por ese estado.
      // Si es undefined (omitido), se omite la condición de activo por completo para traer el catálogo completisimo.
      ...(activo !== undefined && { activo }),
      marca_activa:     true,
      categoria_activa: true,

      // ── Rango de precios ──────────────────────────────────────────────
      // Usamos gte (>=) y lte (<=). Si solo viene uno de los dos,
      // Prisma aplica solo esa condición. Si no viene ninguno, esta clave
      // queda como objeto vacío y Prisma la ignora automáticamente.
      precio_lista: {
        ...(precioMin !== undefined && { gte: precioMin }),
        ...(precioMax !== undefined && { lte: precioMax }),
      },

      // ── Filtro por ID de marca numérico (exacto) ─────────────────────────
      ...(id_marca !== undefined && { id_marca }),

      // ── Filtro por ID de categoría numérico (exacto) ─────────────────────
      ...(id_categoria !== undefined && { id_categoria }),

      // ── Filtro por término de búsqueda en modelo (texto parcial) ─────────
      ...(search && {
        nombre_modelo: { contains: search },
      }),

      // ── Filtro por nombre de marca (texto parcial(con escribir una parte ya muestra resultados)) ──
      ...(marca && !id_marca && {  // ← entrá a la tabla marcas si no se pasó id_marca
        marcas: {
          // MySQL es case-insensitive por defecto → "nike", "Nike" y "NIKE" devuelven los mismos resultados
          nombre_marca: { contains: marca },
        },
      }),

      // ── Filtro por nombre de categoría (texto parcial) ────────────────
      // Igual que marca, navegamos a la tabla "categorias".
      ...(categoria && !id_categoria && {
        categorias: {
          // MySQL es case-insensitive por defecto → "running", "Running" y "RUNNING" devuelven los mismos resultados
          nombre_categoria: { contains: categoria },
        },
      }),
    };

    const [total, data] = await Promise.all([
      this.prisma.modelos_zapatos.count({ where }),
      this.prisma.modelos_zapatos.findMany({
        skip,
        take: limit,
        where,
        // Incluimos los datos de marca y categoría en la respuesta para
        // que el frontend pueda mostrar los nombres sin hacer peticiones extra.
        include: {
          marcas:     { select: { nombre_marca:     true } },
          categorias: { select: { nombre_categoria: true } },
        },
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

    // 2. Ejecutamos la actualización de datos comerciales
    try {
      return await this.prisma.modelos_zapatos.update({
        where: { id_modelo: id },
        data: updateZapatoDto,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Ya existe un modelo llamado "${updateZapatoDto.nombre_modelo}" para esa marca`);
      }
      throw error;
    }
  }

  async activar(id: number) {
    // 1. Verificamos que el zapato exista físicamente en la BD
    const zapato = await this.prisma.modelos_zapatos.findUnique({
      where: { id_modelo: id },
    });

    if (!zapato) {
      throw new NotFoundException(`El zapato con id ${id} no fue encontrado`);
    }

    // 2. Cambiamos la bandera a activo: true (reactivación individual del modelo)
    return this.prisma.modelos_zapatos.update({
      where: { id_modelo: id },
      data: { activo: true },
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

  // ───────────────────────────────────────────────────────────────────────────
  // Ajuste masivo de precios (aumento o descuento porcentual)
  // Permite filtrar por nombre de marca, categoría y/o rango de precios.
  // El SELECT y los UPDATEs ocurren dentro de la misma transacción para
  // garantizar que ningún otro proceso modifique los precios entre medias.
  // ───────────────────────────────────────────────────────────────────────────
  async ajustarPrecios(dto: AjustarPreciosDto) {
    const { porcentaje, marca, categoria, precioMin, precioMax, id_marca, id_categoria } = dto;

    if (porcentaje === 0) {
      throw new BadRequestException('El porcentaje no puede ser 0% (no generaría ningún cambio).');
    }

    const factor = 1 + porcentaje / 100;

    return this.prisma.$transaction(async (tx) => {
      // 1. SELECT dentro de la transacción — ningún otro proceso puede
      //    modificar estos registros hasta que la transacción termine.
      const zapatosAfectados = await tx.modelos_zapatos.findMany({
        where: {
          activo: true,
          ...(id_marca !== undefined && { id_marca }),
          ...(id_categoria !== undefined && { id_categoria }),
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

      // 2. UPDATEs individuales dentro de la misma transacción
      await Promise.all(
        zapatosAfectados.map((zapato) => {
          const precioActual = Number(zapato.precio_lista);
          const nuevoPrecio = Number((precioActual * factor).toFixed(2));

          return tx.modelos_zapatos.update({
            where: { id_modelo: zapato.id_modelo },
            data: { precio_lista: nuevoPrecio },
          });
        }),
      );

      const signo = porcentaje > 0 ? '+' : '';
      return {
        message: `Precios ajustados con éxito (${signo}${porcentaje}%)`,
        zapatosModificados: zapatosAfectados.length,
      };
    });
  }
}
