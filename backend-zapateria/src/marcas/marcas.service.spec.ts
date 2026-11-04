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
  $transaction: vi.fn((cb) => cb(mockPrismaService)),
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
    mockPrismaService.marcas.update.mockResolvedValue({ ...marcaExistente, activa: false });
    mockPrismaService.modelos_zapatos.updateMany.mockResolvedValue({ count: 5 });

    const resultado = await service.inactivarZapatos(idMarca);

    expect(resultado).toEqual({
      message: `Zapatos asociados a la marca con id ${idMarca} inactivados con éxito`,
      zapatosInactivados: 5,
    });
    expect(mockPrismaService.marcas.update).toHaveBeenCalledWith({
      where: { id_marca: idMarca },
      data: { activa: false },
    });
    // ASERCIÓN CLAVE: se debe actualizar `marca_activa`, NO `activo`
    expect(mockPrismaService.modelos_zapatos.updateMany).toHaveBeenCalledWith({
      where: { id_marca: idMarca, marca_activa: true },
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
    mockPrismaService.marcas.update.mockResolvedValue({ ...marcaExistente, activa: true });
    mockPrismaService.modelos_zapatos.updateMany.mockResolvedValue({ count: 5 });

    const resultado = await service.activarZapatos(idMarca);

    expect(resultado).toEqual({
      message: `Zapatos asociados a la marca con id ${idMarca} reactivados con éxito`,
      zapatosReactivados: 5,
    });
    expect(mockPrismaService.marcas.update).toHaveBeenCalledWith({
      where: { id_marca: idMarca },
      data: { activa: true },
    });
    // ASERCIÓN CLAVE: se debe restaurar `marca_activa`, NO sobreescribir `activo`
    expect(mockPrismaService.modelos_zapatos.updateMany).toHaveBeenCalledWith({
      where: { id_marca: idMarca, marca_activa: false },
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

    expect(mockPrismaService.marcas.count).toHaveBeenCalledWith({ where: {} });
    expect(mockPrismaService.marcas.findMany).toHaveBeenCalledWith({
      where: {},
      skip: 10,
      take: 10,
      orderBy: { id_marca: 'asc' },
    });
  });

  it('debería filtrar marcas en servidor por texto o por ID numérico cuando se envía search', async () => {
    mockPrismaService.marcas.count.mockResolvedValue(1);
    mockPrismaService.marcas.findMany.mockResolvedValue([{ id_marca: 3, nombre_marca: 'Puma', activa: true }]);

    await service.findAll({ page: 1, limit: 20, search: 'Pum' });
    expect(mockPrismaService.marcas.findMany).toHaveBeenCalledWith({
      where: { nombre_marca: { contains: 'Pum' } },
      skip: 0,
      take: 20,
      orderBy: { id_marca: 'asc' },
    });

    await service.findAll({ page: 1, limit: 20, search: '3', activa: true });
    expect(mockPrismaService.marcas.findMany).toHaveBeenLastCalledWith({
      where: { OR: [{ nombre_marca: { contains: '3' } }, { id_marca: 3 }], activa: true },
      skip: 0,
      take: 20,
      orderBy: { id_marca: 'asc' },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 8: findOne() exitoso
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar los datos de la marca cuando existe el ID buscado', async () => {
    // 1. ARRANGE: Preparamos la marca existente en la base de datos
    const idMarca = 1;
    const marcaEsperada = { id_marca: idMarca, nombre_marca: 'Nike' };
    mockPrismaService.marcas.findUnique.mockResolvedValue(marcaEsperada);

    // 2. ACT: Invocamos el método findOne
    const resultado = await service.findOne(idMarca);

    // 3. ASSERT: Verificamos que devuelva la marca y se haya consultado con el ID correcto
    expect(resultado).toEqual(marcaEsperada);
    expect(mockPrismaService.marcas.findUnique).toHaveBeenCalledWith({
      where: { id_marca: idMarca },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 9: update() exitoso
  // ───────────────────────────────────────────────────────────────────────────
  it('debería actualizar el nombre de la marca correctamente si existe y no colisiona', async () => {
    // 1. ARRANGE: Marca existente y nuevos datos
    const idMarca = 1;
    const marcaExistente = { id_marca: idMarca, nombre_marca: 'Nike' };
    const dtoActualizacion = { nombre_marca: 'Nike Original' };
    const marcaActualizada = { id_marca: idMarca, nombre_marca: 'Nike Original' };

    mockPrismaService.marcas.findUnique.mockResolvedValue(marcaExistente);
    mockPrismaService.marcas.update.mockResolvedValue(marcaActualizada);

    // 2. ACT: Ejecutamos la actualización
    const resultado = await service.update(idMarca, dtoActualizacion);

    // 3. ASSERT: Verificamos que devuelva el registro actualizado y se llame con where y data
    expect(resultado).toEqual(marcaActualizada);
    expect(mockPrismaService.marcas.update).toHaveBeenCalledWith({
      where: { id_marca: idMarca },
      data: dtoActualizacion,
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 10: update() con nombre duplicado (Error P2002)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si el nuevo nombre de marca ya está en uso (P2002)', async () => {
    // 1. ARRANGE: La marca existe, pero el nuevo nombre ya pertenece a otra fila
    const idMarca = 1;
    const marcaExistente = { id_marca: idMarca, nombre_marca: 'Nike' };
    const dtoActualizacion = { nombre_marca: 'Adidas' };

    mockPrismaService.marcas.findUnique.mockResolvedValue(marcaExistente);
    const errorP2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '7.0.0',
    });
    mockPrismaService.marcas.update.mockRejectedValue(errorP2002);

    // 2. ACT & 3. ASSERT: Se espera ConflictException con mensaje explicativo
    await expect(service.update(idMarca, dtoActualizacion)).rejects.toThrow(ConflictException);
    await expect(service.update(idMarca, dtoActualizacion)).rejects.toThrow('La marca "Adidas" ya existe');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 11: update() cuando la marca no existe (P2025)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException al intentar actualizar una marca inexistente (P2025)', async () => {
    const idInexistente = 999;
    mockPrismaService.marcas.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: '7.0.0',
      }),
    );

    await expect(service.update(idInexistente, { nombre_marca: 'Marca Fantasma' })).rejects.toThrow(NotFoundException);
    expect(mockPrismaService.marcas.findUnique).not.toHaveBeenCalled();
  });

  it('debería lanzar NotFoundException en remove(), inactivarZapatos() y activarZapatos() si la marca no existe (P2025)', async () => {
    const errorP2025 = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '7.0.0',
    });

    mockPrismaService.marcas.delete.mockRejectedValueOnce(errorP2025);
    await expect(service.remove(999)).rejects.toThrow(NotFoundException);

    mockPrismaService.marcas.update.mockRejectedValueOnce(errorP2025);
    await expect(service.inactivarZapatos(999)).rejects.toThrow(NotFoundException);

    mockPrismaService.marcas.update.mockRejectedValueOnce(errorP2025);
    await expect(service.activarZapatos(999)).rejects.toThrow(NotFoundException);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 12: remove() exitoso (sin zapatos asociados)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería eliminar físicamente la marca si existe y no tiene zapatos asociados', async () => {
    // 1. ARRANGE: Marca existente sin restricciones
    const idMarca = 2;
    const marcaExistente = { id_marca: idMarca, nombre_marca: 'Reebok' };

    mockPrismaService.marcas.findUnique.mockResolvedValue(marcaExistente);
    mockPrismaService.marcas.delete.mockResolvedValue(marcaExistente);

    // 2. ACT: Invocamos el borrado físico
    const resultado = await service.remove(idMarca);

    // 3. ASSERT: Devuelve la marca borrada y Prisma ejecutó delete
    expect(resultado).toEqual(marcaExistente);
    expect(mockPrismaService.marcas.delete).toHaveBeenCalledWith({
      where: { id_marca: idMarca },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 13: Manejo de errores no capturados (rethrow genérico en create y remove)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería relanzar cualquier error inesperado en create() que no sea P2002', async () => {
    // 1. ARRANGE: Error genérico de base de datos o conexión
    const errorGenerico = new Error('Database connection timeout');
    mockPrismaService.marcas.create.mockRejectedValue(errorGenerico);

    // 2. ACT & 3. ASSERT: El servicio debe dejar pasar el error sin capturarlo como ConflictException
    await expect(service.create({ nombre_marca: 'Puma' })).rejects.toThrow('Database connection timeout');
  });

  it('debería relanzar cualquier error inesperado en remove() que no sea P2003', async () => {
    // 1. ARRANGE: La marca existe, pero delete falla por error genérico
    const idMarca = 3;
    mockPrismaService.marcas.findUnique.mockResolvedValue({ id_marca: idMarca, nombre_marca: 'Vans' });
    const errorInesperado = new Error('Disk full');
    mockPrismaService.marcas.delete.mockRejectedValue(errorInesperado);

    // 2. ACT & 3. ASSERT: Se relanza la excepción original
    await expect(service.remove(idMarca)).rejects.toThrow('Disk full');
  });

  it('debería relanzar cualquier error inesperado en update() que no sea P2002', async () => {
    // 1. ARRANGE: La marca existe, pero update falla por error no conocido
    const idMarca = 4;
    mockPrismaService.marcas.findUnique.mockResolvedValue({ id_marca: idMarca, nombre_marca: 'Converse' });
    const errorInesperado = new Error('Deadlock detected');
    mockPrismaService.marcas.update.mockRejectedValue(errorInesperado);

    // 2. ACT & 3. ASSERT: Se relanza el error
    await expect(service.update(idMarca, { nombre_marca: 'Converse All Star' })).rejects.toThrow('Deadlock detected');
  });
});
