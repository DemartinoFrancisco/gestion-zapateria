import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateZapatoDto } from './dto/create-zapato.dto.js';
import { UpdateZapatoDto } from './dto/update-zapato.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ZapatosService {
  // Inyectamos el PrismaService para poder hablar con la base de datos
  constructor(private prisma: PrismaService) {}

  async create(createZapatoDto: CreateZapatoDto) {
    return this.prisma.modelos_zapatos.create({
      data: createZapatoDto,
    });
  }

  async findAll() {
    return this.prisma.modelos_zapatos.findMany({
      where: { activo: true }, // Solo traemos los zapatos que no fueron "borrados"("apagados" poniendo su estado activo en false)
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