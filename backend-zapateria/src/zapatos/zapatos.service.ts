import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Prisma }                         from '@prisma/client';
import { CreateZapatoDto }               from './dto/create-zapato.dto.js';
import { UpdateZapatoDto }               from './dto/update-zapato.dto.js';
import { FilterZapatosDto }              from './dto/filter-zapatos.dto.js';
import { AjustarPreciosDto }             from './dto/ajustar-precios.dto.js';
import { PrismaService }                 from '../prisma/prisma.service.js';

// Escapa los comodines de LIKE (% y _)(hace que mysql los tome como caracteres comunes y corrientes, asi si alguien los escribe en el buscador, no altera por accidente a todos los registros) para que el texto del usuario se busque literalmente
const escaparLike = (texto: string) => texto.replace(/[\\%_]/g, (c) => `\\${c}`);

@Injectable()
export class ZapatosService {
  // Inyectamos el PrismaService para poder hablar con la base de datos, asi usamos una única instancia compartida de prismaService para todo el proyecto
  constructor(private readonly prisma: PrismaService) {}

  // ───────────────────────────────────────────────────────────────────────────
  // Crear un modelo. Valida que tanto la marca como la categoría existan y
  // se encuentren activas (activa: true) antes de permitir el alta.
  // ───────────────────────────────────────────────────────────────────────────
  async create(createZapatoDto: CreateZapatoDto) {
    const { marcaActiva, categoriaActiva } = await this.obtenerBanderasPadre(
      createZapatoDto.id_marca,
      createZapatoDto.id_categoria,
    );

    if (!marcaActiva) {
      throw new BadRequestException('No se puede crear un zapato con una marca inactiva');
    }
    if (!categoriaActiva) {
      throw new BadRequestException('No se puede crear un zapato con una categoría inactiva');
    }

    try {
      return await this.prisma.modelos_zapatos.create({
        data: {
          nombre_modelo: createZapatoDto.nombre_modelo,
          id_marca: createZapatoDto.id_marca,
          id_categoria: createZapatoDto.id_categoria,
          precio_lista: createZapatoDto.precio_lista,
          marca_activa: true,
          categoria_activa: true,
        },
      });
    } catch (error) {
      throw this.traducirErrorPrisma(error, createZapatoDto.nombre_modelo);
    }
  }

  async findAll(filtros: FilterZapatosDto = {}) {
    const { marca, categoria, id_marca, id_categoria, search, activo, precioMin, precioMax, page = 1, limit = 20 } = filtros;
    const skip = (page - 1) * limit;

    if (precioMin !== undefined && precioMax !== undefined && precioMin > precioMax) {
      throw new BadRequestException('precioMin no puede ser mayor que precioMax');
    }

    const where: Prisma.modelos_zapatosWhereInput = {
      // ── Estado efectivo del zapato (propio + jerárquico de marca y categoría) ──
      // Un zapato está efectivamente ACTIVO si y solo si:
      //   activo == true  AND  marca_activa == true  AND  categoria_activa == true
      // Y está efectivamente INACTIVO si cualquiera de las 3 banderas es false:
      //   activo == false  OR  marca_activa == false  OR  categoria_activa == false
      // Si filtros.activo es undefined ("Todos"), no se filtra por ninguna de las 3
      // para que el panel de administración muestre el catálogo completo.
      ...(activo === true && {
        activo:           true,
        marca_activa:     true,
        categoria_activa: true,
      }),
      ...(activo === false && {
        OR: [
          { activo: false },
          { marca_activa: false },
          { categoria_activa: false },
        ],
      }),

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
        // Orden determinístico: sin orderBy, skip/take puede repetir u omitir filas entre páginas
        orderBy: { id_modelo: 'asc' },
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
    // 1. Busca el zapato asegurándose de que cumpla la triple condición de visibilidad:
    //    activo: true, marca_activa: true y categoria_activa: true
    const zapato = await this.prisma.modelos_zapatos.findFirst({
      where: {
        id_modelo: id,
        activo: true,
        marca_activa: true,
        categoria_activa: true,
      },
    });

    // 2. Si Prisma devuelve null (porque no existe o porque él, su marca o su categoría están inactivos), tira el 404
    if (!zapato) {
      throw new NotFoundException(`El zapato con id ${id} no fue encontrado`);
    }

    // 3. Si existe y es visible en catálogo, lo devuelve normalmente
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

    // 2. Si cambia de marca o de categoría, re-sincronizamos la bandera heredada correspondiente
    const data: Prisma.modelos_zapatosUncheckedUpdateInput = {
      ...(updateZapatoDto.nombre_modelo !== undefined && { nombre_modelo: updateZapatoDto.nombre_modelo }),
      ...(updateZapatoDto.id_marca !== undefined && { id_marca: updateZapatoDto.id_marca }),
      ...(updateZapatoDto.id_categoria !== undefined && { id_categoria: updateZapatoDto.id_categoria }),
      ...(updateZapatoDto.precio_lista !== undefined && { precio_lista: updateZapatoDto.precio_lista }),
    };

    if (updateZapatoDto.id_marca !== undefined && updateZapatoDto.id_marca !== zapato.id_marca) {
      const marca = await this.prisma.marcas.findUnique({
        where: { id_marca: updateZapatoDto.id_marca },
        select: { activa: true },
      });
      if (!marca) {
        throw new NotFoundException(`La marca con id ${updateZapatoDto.id_marca} no existe`);
      }
      if (!marca.activa) {
        throw new BadRequestException('No se puede asignar una marca inactiva al zapato');
      }
      data.marca_activa = true;
    }

    if (updateZapatoDto.id_categoria !== undefined && updateZapatoDto.id_categoria !== zapato.id_categoria) {
      const categoria = await this.prisma.categorias.findUnique({
        where: { id_categoria: updateZapatoDto.id_categoria },
        select: { activa: true },
      });
      if (!categoria) {
        throw new NotFoundException(`La categoría con id ${updateZapatoDto.id_categoria} no existe`);
      }
      if (!categoria.activa) {
        throw new BadRequestException('No se puede asignar una categoría inactiva al zapato');
      }
      data.categoria_activa = true;
    }

    // 3. Ejecutamos la actualización de datos comerciales
    try {
      return await this.prisma.modelos_zapatos.update({
        where: { id_modelo: id },
        data,
      });
    } catch (error) {
      throw this.traducirErrorPrisma(error, updateZapatoDto.nombre_modelo ?? zapato.nombre_modelo);
    }
  }

  async activar(id: number) {
    const zapato = await this.prisma.modelos_zapatos.findUnique({
      where: { id_modelo: id },
      select: { marca_activa: true, categoria_activa: true },
    });

    if (!zapato) {
      throw new NotFoundException(`El zapato con id ${id} no fue encontrado`);
    }

    if (zapato.marca_activa === false || zapato.categoria_activa === false) {
      throw new BadRequestException(
        'No se puede reactivar el zapato porque su marca o categoría se encuentra inactiva. Primero reactivá la marca/categoría o editá el zapato.',
      );
    }

    try {
      return await this.prisma.modelos_zapatos.update({
        where: { id_modelo: id },
        data: { activo: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException(`El zapato con id ${id} no fue encontrado`);
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Inactivación lógica (activo: false). PATCH /zapatos/:id/inactivar
  // ───────────────────────────────────────────────────────────────────────────
  async inactivar(id: number) {
    // Borrado lógico individual en 1 sola consulta (P2025 -> 404 si no existe o ya está inactivo)
    try {
      return await this.prisma.modelos_zapatos.update({
        where: { id_modelo: id, activo: true },
        data: { activo: false },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException(`El zapato con id ${id} no fue encontrado`);
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Borrado físico blindado (Safe Hard Delete): DELETE /zapatos/:id
  // Sirve para corregir errores de carga (ej: modelo cargado por equivocación).
  // Si el modelo ya tiene talles (y por lo tanto potencialmente movimientos de stock),
  // la restricción de FK (P2003) lo rechaza con 409 en 1 sola consulta: en ese caso
  // corresponde inactivarlo, no borrarlo.
  // ───────────────────────────────────────────────────────────────────────────
  async eliminar(id: number) {
    try {
      return await this.prisma.modelos_zapatos.delete({
        where: { id_modelo: id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        // P2003: el modelo tiene talles registrados en inventario_talles (FK RESTRICT)
        if (error.code === 'P2003') {
          throw new ConflictException(
            'No se puede eliminar el modelo porque tiene talles registrados en el inventario. Inactivalo en su lugar.',
          );
        }
        // P2025: el modelo con ese ID no existe
        if (error.code === 'P2025') {
          throw new NotFoundException(`El zapato con id ${id} no fue encontrado`);
        }
      }
      throw error;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Ajuste masivo de precios (aumento o descuento porcentual)
  // Permite filtrar por id/nombre de marca, id/nombre de categoría y/o rango de precios.
  //
  // UNA sola sentencia UPDATE atómica ejecutada por MySQL:
  //   UPDATE ... SET precio_lista = ROUND(precio_lista * (100 + ?) / 100, 2) WHERE ...
  // - 1 viaje a la base (antes: 1 SELECT + N UPDATE) → O(1) round-trips.
  // - Sin "lost updates": la fila se lee, calcula y escribe dentro del mismo UPDATE (bajo lock de fila).
  // - El redondeo lo hace MySQL sobre DECIMAL, sin errores de float de JavaScript.
  // Solo se ajustan los zapatos visibles en catálogo (activo, marca_activa y categoria_activa).
  // ───────────────────────────────────────────────────────────────────────────
  async ajustarPrecios(dto: AjustarPreciosDto) {
    const { porcentaje, marca, categoria, precioMin, precioMax, id_marca, id_categoria } = dto;

    if (porcentaje === 0) {
      throw new BadRequestException('El porcentaje no puede ser 0% (no generaría ningún cambio).');
    }

    if (precioMin !== undefined && precioMax !== undefined && precioMin > precioMax) {
      throw new BadRequestException('precioMin no puede ser mayor que precioMax');
    }

    const condiciones: Prisma.Sql[] = [
      Prisma.sql`z.activo = 1`,
      Prisma.sql`z.marca_activa = 1`,
      Prisma.sql`z.categoria_activa = 1`,
    ];
    if (id_marca !== undefined) condiciones.push(Prisma.sql`z.id_marca = ${id_marca}`);
    if (id_categoria !== undefined) condiciones.push(Prisma.sql`z.id_categoria = ${id_categoria}`);
    if (precioMin !== undefined) condiciones.push(Prisma.sql`z.precio_lista >= ${precioMin}`);
    if (precioMax !== undefined) condiciones.push(Prisma.sql`z.precio_lista <= ${precioMax}`);
    if (marca && id_marca === undefined) {
      condiciones.push(Prisma.sql`m.nombre_marca LIKE ${'%' + escaparLike(marca) + '%'}`);
    }
    if (categoria && id_categoria === undefined) {
      condiciones.push(Prisma.sql`c.nombre_categoria LIKE ${'%' + escaparLike(categoria) + '%'}`);
    }

    let zapatosModificados: number;
    try {
      zapatosModificados = await this.prisma.$executeRaw`
        UPDATE modelos_zapatos z
        JOIN marcas m     ON m.id_marca     = z.id_marca
        JOIN categorias c ON c.id_categoria = z.id_categoria
        SET z.precio_lista = ROUND(z.precio_lista * (100 + ${porcentaje}) / 100, 2)
        WHERE ${Prisma.join(condiciones, ' AND ')}
      `;
    } catch (error) {
      // El UPDATE es atómico: si algún precio resultante viola DECIMAL(10,2) o CHECK (> 0), NO se aplica ninguno
      if (/out of range|check constraint|chk_|1264|3819/i.test(String((error as Error)?.message))) {
        throw new BadRequestException(
          'El ajuste dejaría al menos un precio fuera del rango permitido (mayor a 0 y menor a 100.000.000). No se modificó ningún precio.',
        );
      }
      throw error;
    }

    if (zapatosModificados === 0) {
      return {
        message: 'No se encontraron zapatos activos que coincidan con los criterios seleccionados',
        zapatosModificados: 0,
      };
    }

    const signo = porcentaje > 0 ? '+' : '';
    return {
      message: `Precios ajustados con éxito (${signo}${porcentaje}%)`,
      zapatosModificados,
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Helpers privados
  // ───────────────────────────────────────────────────────────────────────────

  // Busca marca y categoría en paralelo; 404 si alguna no existe. Devuelve su estado `activa`.
  private async obtenerBanderasPadre(id_marca: number, id_categoria: number) {
    const [marca, categoria] = await Promise.all([
      this.prisma.marcas.findUnique({ where: { id_marca }, select: { activa: true } }),
      this.prisma.categorias.findUnique({ where: { id_categoria }, select: { activa: true } }),
    ]);

    if (!marca) {
      throw new NotFoundException(`La marca con id ${id_marca} no existe`);
    }
    if (!categoria) {
      throw new NotFoundException(`La categoría con id ${id_categoria} no existe`);
    }

    return { marcaActiva: marca.activa, categoriaActiva: categoria.activa };
  }

  // Traduce errores conocidos de Prisma a excepciones HTTP (P2002 duplicado, P2003 FK inexistente)
  private traducirErrorPrisma(error: unknown, nombreModelo?: string) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        return new ConflictException(`Ya existe un modelo llamado "${nombreModelo}" para esa marca`);
      }
      if (error.code === 'P2003') {
        return new NotFoundException('La marca o la categoría indicada no existe');
      }
    }
    return error;
  }
}
