import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStockDto } from './dto/create-stock.dto.js';

@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────────────────────────────────────────────────────────────────────
  // Crear un nuevo registro de inventario (talle y stock de un modelo de zapato)
  // 1. Valida existencia del zapato (NotFoundException)
  // 2. Valida que el zapato esté activo (BadRequestException si está inactivo)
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
    
    // REGLA DE NEGOCIO: Bloqueamos el ingreso de mercadería nueva si el modelo está inactivo/discontinuado.
    // (El stock preexistente sí se mantiene en la base de datos para poder vender el remanente físico).
    if (!zapato.activo) {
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
  // Obtener todos los registros de inventario
  // ───────────────────────────────────────────────────────────────────────────
  async findAll() {
    return this.prisma.inventario_talles.findMany();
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
  // Borrado físico blindado (Safe Hard Delete) del registro de inventario (sirve para corregir errores humanos especificos,
  // como por ejemplo poner un talle 48 para un modelo de zapatos de bebe)
  // 1. Busca el registro de inventario (lanza NotFoundException si no existe).
  // 2. Cuenta los movimientos históricos en movimientos_stock.
  // 3. Si tiene movimientos (> 0), bloquea el borrado con ConflictException para
  //    garantizar la integridad referencial y la auditoría.
  // 4. Si tiene 0 movimientos, permite el borrado físico para corregir errores humanos de tipeo.
  // ───────────────────────────────────────────────────────────────────────────
  async remove(id: number) {
    await this.findOne(id);

    const movimientosCount = await this.prisma.movimientos_stock.count({
      where: { id_inventario: id },
    });

    if (movimientosCount > 0) {
      throw new ConflictException(
        'No se puede eliminar el talle porque ya posee movimientos de stock en el historial de auditoría',
      );
    }

    return this.prisma.inventario_talles.delete({
      where: { id_inventario: id },
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Consulta de talles y stock disponibles por modelo de calzado
  // ───────────────────────────────────────────────────────────────────────────
  async findByModelo(id_modelo: number) {
    return this.prisma.inventario_talles.findMany({
      where: { id_modelo },
    });
  }
}

