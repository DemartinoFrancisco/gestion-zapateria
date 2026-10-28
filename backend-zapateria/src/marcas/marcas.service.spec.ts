import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MarcasService } from './marcas.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMarcaDto } from './dto/create-marca.dto.js';

// ─────────────────────────────────────────────────────────────────────────────
// TEST DOUBLE: Mock del PrismaService
// ─────────────────────────────────────────────────────────────────────────────
const mockPrismaService = {
  marcas: {
    create:     vi.fn(),
    findMany:   vi.fn(),
    findUnique: vi.fn(),
    update:     vi.fn(),
    delete:     vi.fn(),
    count:      vi.fn(),
  },
  modelos_zapatos: {
    updateMany: vi.fn(),
  },
};

describe('MarcasService (Unit Tests)', () => {
  let service: MarcasService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MarcasService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<MarcasService>(MarcasService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 1: create() exitoso
  // ───────────────────────────────────────────────────────────────────────────
  it('debería crear una marca correctamente y retornar el registro con su id', async () => {
    const infoDadaPorElUsuario: CreateMarcaDto = {
      nombre_marca: 'Nike',
    };

    const marcaPersistidaEnBD = {
      id_marca:     1,
      nombre_marca: 'Nike',
    };

    mockPrismaService.marcas.create.mockResolvedValue(marcaPersistidaEnBD);

    const resultado = await service.create(infoDadaPorElUsuario);

    expect(resultado).toEqual(marcaPersistidaEnBD);
    expect(mockPrismaService.marcas.create).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.marcas.create).toHaveBeenCalledWith({
      data: infoDadaPorElUsuario,
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 2: create() con nombre duplicado (Error P2002)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si el nombre de la marca ya existe (P2002)', async () => {
    const infoDadaPorElUsuario: CreateMarcaDto = {
      nombre_marca: 'Nike',
    };

    const errorP2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '7.0.0',
    });

    mockPrismaService.marcas.create.mockRejectedValue(errorP2002);

    await expect(service.create(infoDadaPorElUsuario)).rejects.toThrow(ConflictException);
    await expect(service.create(infoDadaPorElUsuario)).rejects.toThrow(
      'La marca "Nike" ya existe',
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 3: findOne() marca inexistente
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException si la marca no existe', async () => {
    const idInexistente = 999;
    mockPrismaService.marcas.findUnique.mockResolvedValue(null);

    await expect(service.findOne(idInexistente)).rejects.toThrow(NotFoundException);
    await expect(service.findOne(idInexistente)).rejects.toThrow(
      `La marca con id ${idInexistente} no fue encontrada`,
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 4: remove() con restricción de Foreign Key (Error P2003)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si tiene zapatos asociados al intentar borrarla (P2003)', async () => {
    const idMarca = 1;
    const marcaExistente = { id_marca: idMarca, nombre_marca: 'Adidas' };

    mockPrismaService.marcas.findUnique.mockResolvedValue(marcaExistente);

    const errorP2003 = new Prisma.PrismaClientKnownRequestError('Foreign key constraint failed', {
      code: 'P2003',
      clientVersion: '7.0.0',
    });

    mockPrismaService.marcas.delete.mockRejectedValue(errorP2003);

    await expect(service.remove(idMarca)).rejects.toThrow(ConflictException);
    await expect(service.remove(idMarca)).rejects.toThrow(
      'No se puede borrar la marca porque tiene zapatos asociados en el inventario',
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 5: inactivarZapatos() — con banderas
  // Verifica que la inactivación en cascada toque únicamente `marca_activa`
  // y NO el campo `activo` del zapato (para preservar su estado individual)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería inactivar la bandera marca_activa de los zapatos asociados sin tocar su campo activo individual', async () => {
    const idMarca = 1;
    const marcaExistente = { id_marca: idMarca, nombre_marca: 'Puma' };

    mockPrismaService.marcas.findUnique.mockResolvedValue(marcaExistente);
    mockPrismaService.modelos_zapatos.updateMany.mockResolvedValue({ count: 5 });

    const resultado = await service.inactivarZapatos(idMarca);

    expect(resultado).toEqual({
      message: `Zapatos asociados a la marca con id ${idMarca} inactivados con éxito`,
      zapatosInactivados: 5,
    });
    // ASERCIÓN CLAVE: se debe actualizar `marca_activa`, NO `activo`
    expect(mockPrismaService.modelos_zapatos.updateMany).toHaveBeenCalledWith({
      where: { id_marca: idMarca },
      data: { marca_activa: false },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 6: activarZapatos() — con banderas
  // Verifica que la reactivación en cascada solo restaure `marca_activa`
  // y NO sobrescriba el campo `activo` individual de cada zapato
  // ───────────────────────────────────────────────────────────────────────────
  it('debería restaurar la bandera marca_activa de los zapatos asociados sin tocar su campo activo individual', async () => {
    const idMarca = 1;
    const marcaExistente = { id_marca: idMarca, nombre_marca: 'Puma' };

    mockPrismaService.marcas.findUnique.mockResolvedValue(marcaExistente);
    mockPrismaService.modelos_zapatos.updateMany.mockResolvedValue({ count: 5 });

    const resultado = await service.activarZapatos(idMarca);

    expect(resultado).toEqual({
      message: `Zapatos asociados a la marca con id ${idMarca} reactivados con éxito`,
      zapatosReactivados: 5,
    });
    // ASERCIÓN CLAVE: se debe restaurar `marca_activa`, NO sobreescribir `activo`
    expect(mockPrismaService.modelos_zapatos.updateMany).toHaveBeenCalledWith({
      where: { id_marca: idMarca },
      data: { marca_activa: true },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 7: findAll() con paginación
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar las marcas paginadas junto con los metadatos correspondientes', async () => {
    const mockMarcas = [
      { id_marca: 1, nombre_marca: 'Nike' },
      { id_marca: 2, nombre_marca: 'Adidas' },
    ];

    mockPrismaService.marcas.count.mockResolvedValue(25);
    mockPrismaService.marcas.findMany.mockResolvedValue(mockMarcas);

    const resultado = await service.findAll({ page: 2, limit: 10 });

    expect(resultado).toEqual({
      data: mockMarcas,
      meta: {
        total: 25,
        page: 2,
        lastPage: 3,
      },
    });

    expect(mockPrismaService.marcas.count).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.marcas.findMany).toHaveBeenCalledWith({
      skip: 10,
      take: 10,
    });
  });
});
