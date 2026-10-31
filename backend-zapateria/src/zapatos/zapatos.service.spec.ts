import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ZapatosService } from './zapatos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateZapatoDto } from './dto/create-zapato.dto.js';
import { AjustarPreciosDto } from './dto/ajustar-precios.dto.js';

// ─────────────────────────────────────────────────────────────────────────────
// TEST DOUBLE: Mock del PrismaService
//
// En lugar de inyectar el PrismaService real (que intentaría conectarse
// a MariaDB), creamos un objeto plano cuyas propiedades imitan
// exactamente la API que ZapatosService necesita:
//   prisma.modelos_zapatos.create()
//   prisma.modelos_zapatos.findMany()
//   prisma.modelos_zapatos.findFirst()
//
// Cada método es un `vi.fn()`: una función espía que no hace nada por
// defecto, pero que podemos programar con `.mockResolvedValue()` para
// que devuelva el dato que necesitemos en cada test.
// ─────────────────────────────────────────────────────────────────────────────
const mockPrismaService = {
  modelos_zapatos: {
    create:     vi.fn(),
    findMany:   vi.fn(),
    findFirst:  vi.fn(),
    findUnique: vi.fn(),
    update:     vi.fn(),
    count:      vi.fn(),
  },
  $transaction: vi.fn((callbackOrOps) => {
    if (typeof callbackOrOps === 'function') {
      return callbackOrOps(mockPrismaService);
    }
    return Promise.resolve(callbackOrOps);
  }),
};

// ─────────────────────────────────────────────────────────────────────────────
// SUITE PRINCIPAL
// ─────────────────────────────────────────────────────────────────────────────
describe('ZapatosService (Unit Tests)', () => {
  let service: ZapatosService;

  // Se ejecuta antes de CADA test para garantizar aislamiento total.
  // Reconstruimos el módulo de NestJS en memoria, reemplazando el
  // PrismaService real por nuestro mock mediante `useValue`.
  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ZapatosService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,   // <── inyección del Test Double
        },
      ],
    }).compile();

    service = module.get<ZapatosService>(ZapatosService);

    // Aseguramos que $transaction ejecute el callback pasando el mock de Prisma
    mockPrismaService.$transaction.mockImplementation((cb) => {
      if (typeof cb === 'function') {
        return cb(mockPrismaService);
      }
      return cb;
    });
  });

  // Limpiamos el historial de llamadas de los mocks después de cada test
  // para que un test no contamine las aserciones del siguiente.
  afterEach(() => {
    vi.clearAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 1 — create()
  // Verifica que el servicio pase el DTO a Prisma y reenvíe al llamador
  // exactamente lo que la base de datos devuelve tras la inserción.
  //
  // ¿Por qué `zapatoCreado` tiene `id_modelo` si el DTO no lo tiene?
  // Porque en la vida real la BD genera el ID automáticamente (AUTO_INCREMENT).
  // El mock simula esa respuesta: recibe el DTO → devuelve el registro completo.
  // El servicio simplemente hace pass-through de ese retorno.
  // Por eso no comparamos `resultado` con `dto` (incompleto), sino con
  // `zapatoCreado` (lo que Prisma devolvería con el id ya asignado).
  // ───────────────────────────────────────────────────────────────────────────
  it('debería crear un zapato correctamente y retornar el registro persistido con su id generado', async () => {
    // ARRANGE ─────────────────────────────────────────────────────────────────
    // Payload que llega del controller (lo que envió el usuario a traves del frontend) (sin id, sin activo: la BD los pone)
    const infoDadaPorElUsuario: CreateZapatoDto = {
      nombre_modelo: 'Air Max 90',
      id_marca:      1,
      id_categoria:  2,
      precio_lista:  89999,
    };

    // Lo que la BD "devuelve" tras la inserción: el mismo dato + id generado
    const registroDevueltoPorLaBD = {
      id_modelo:     1,       // ← AUTO_INCREMENT: la BD lo asigna
      nombre_modelo: 'Air Max 90',
      id_marca:      1,
      id_categoria:  2,
      precio_lista:  89999,
      activo:        true,    // ← valor default de la BD
    };

    mockPrismaService.modelos_zapatos.create.mockResolvedValue(registroDevueltoPorLaBD);

    // ACT ─────────────────────────────────────────────────────────────────────
    const resultado = await service.create(infoDadaPorElUsuario);

    // ASSERT ──────────────────────────────────────────────────────────────────
    // 1. El resultado contiene todos los campos del DTO que enviamos
    expect(resultado).toMatchObject(infoDadaPorElUsuario);

    // 2. El resultado también incluye los campos que la BD añade automáticamente
    expect(resultado).toHaveProperty('id_modelo', 1);
    expect(resultado).toHaveProperty('activo', true);

    // 3. El resultado completo es igual al objeto que Prisma devolvió
    expect(resultado).toEqual(registroDevueltoPorLaBD);

    // 2. Prisma fue invocado exactamente una vez con el payload correcto
    expect(mockPrismaService.modelos_zapatos.create).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.modelos_zapatos.create).toHaveBeenCalledWith({
      data: infoDadaPorElUsuario,
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 1b — create() con nombre duplicado (Error P2002)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar ConflictException si el nombre del modelo ya existe (P2002)', async () => {
    const infoDadaPorElUsuario: CreateZapatoDto = {
      nombre_modelo: 'Air Max 90',
      id_marca:      1,
      id_categoria:  2,
      precio_lista:  89999,
    };

    const errorP2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '7.0.0',
    });

    mockPrismaService.modelos_zapatos.create.mockRejectedValue(errorP2002);

    await expect(service.create(infoDadaPorElUsuario)).rejects.toThrow(ConflictException);
    await expect(service.create(infoDadaPorElUsuario)).rejects.toThrow(
      'Ya existe un modelo llamado "Air Max 90" para esa marca',
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 2 — findAll() sin filtro activo (filtro 'Todos')
  // Verifica que si filtros.activo es undefined, se omita la condición
  // de activo por completo para traer el catálogo histórico.
  // ───────────────────────────────────────────────────────────────────────────
  it('debería omitir la condición de activo cuando filtros.activo es undefined (filtro Todos)', async () => {
    // ARRANGE ─────────────────────────────────────────────────────────────────
    const zapatosHistorico = [
      { id_modelo: 1, nombre_modelo: 'Air Max 90',   precio_lista: 89999, activo: true, marca_activa: true, categoria_activa: true },
      { id_modelo: 2, nombre_modelo: 'Chuck Taylor', precio_lista: 54999, activo: false, marca_activa: true, categoria_activa: true },
    ];

    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue(zapatosHistorico);
    mockPrismaService.modelos_zapatos.count.mockResolvedValue(2);

    // ACT ─────────────────────────────────────────────────────────────────────
    const resultado = await service.findAll();

    // ASSERT ──────────────────────────────────────────────────────────────────
    expect(resultado.data).toHaveLength(2);
    expect(resultado.data).toEqual(zapatosHistorico);
    expect(resultado.meta.total).toBe(2);
    expect(resultado.meta.lastPage).toBe(1);

    // El servicio NO debe incluir la propiedad activo en el where
    expect(mockPrismaService.modelos_zapatos.findMany).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      where: {
        marca_activa:     true,
        categoria_activa: true,
        precio_lista:     {},
      },
      include: {
        marcas:     { select: { nombre_marca:     true } },
        categorias: { select: { nombre_categoria: true } },
      },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 3 — findAll() con filtros.activo explícito (true o false)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería filtrar por activo: true cuando se solicita explícitamente', async () => {
    // ARRANGE ─────────────────────────────────────────────────────────────────
    const zapatoActivo = { id_modelo: 1, nombre_modelo: 'Air Max 90', precio_lista: 89999, activo: true, marca_activa: true, categoria_activa: true };
    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue([zapatoActivo]);
    mockPrismaService.modelos_zapatos.count.mockResolvedValue(1);

    // ACT ─────────────────────────────────────────────────────────────────────
    const resultado = await service.findAll({ activo: true });

    // ASSERT ──────────────────────────────────────────────────────────────────
    expect(resultado.data).toHaveLength(1);
    expect(resultado.data[0]).toEqual(zapatoActivo);
    expect(resultado.meta.total).toBe(1);
    expect(resultado.meta.lastPage).toBe(1);

    expect(mockPrismaService.modelos_zapatos.findMany).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      where: {
        activo:           true,
        marca_activa:     true,
        categoria_activa: true,
        precio_lista:     {},
      },
      include: {
        marcas:     { select: { nombre_marca:     true } },
        categorias: { select: { nombre_categoria: true } },
      },
    });
  });

  it('debería filtrar por activo: false cuando se solicita explícitamente', async () => {
    // ARRANGE ─────────────────────────────────────────────────────────────────
    const zapatoInactivo = { id_modelo: 2, nombre_modelo: 'Modelo Dado de Baja', precio_lista: 49999, activo: false, marca_activa: true, categoria_activa: true };
    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue([zapatoInactivo]);
    mockPrismaService.modelos_zapatos.count.mockResolvedValue(1);

    // ACT ─────────────────────────────────────────────────────────────────────
    const resultado = await service.findAll({ activo: false });

    // ASSERT ──────────────────────────────────────────────────────────────────
    expect(resultado.data).toHaveLength(1);
    expect(resultado.data[0]).toEqual(zapatoInactivo);
    expect(resultado.meta.total).toBe(1);
    expect(resultado.meta.lastPage).toBe(1);

    expect(mockPrismaService.modelos_zapatos.findMany).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      where: {
        activo:           false,
        marca_activa:     true,
        categoria_activa: true,
        precio_lista:     {},
      },
      include: {
        marcas:     { select: { nombre_marca:     true } },
        categorias: { select: { nombre_categoria: true } },
      },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 4 — findOne() con id inexistente
  // Verifica que el servicio lanze una NotFoundException (HTTP 404) cuando
  // Prisma devuelve null (registro no existe o está dado de baja lógica).
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar una NotFoundException cuando el zapato buscado no existe o está inactivo', async () => {
    // ARRANGE: Prisma devuelve null → el zapato no existe (o activo = false)
    const idInexistente = 999;
    mockPrismaService.modelos_zapatos.findFirst.mockResolvedValue(null);

    // verificamos que falla
    await expect(service.findOne(idInexistente)).rejects.toThrow(NotFoundException);

    // Verificamos también el mensaje exacto del error para mayor precisión
    await expect(service.findOne(idInexistente)).rejects.toThrow(
      `El zapato con id ${idInexistente} no fue encontrado`,
    );

    // Y que la query incluyó el filtro correcto (id + borrado lógico)
    expect(mockPrismaService.modelos_zapatos.findFirst).toHaveBeenCalledWith({
      where: { id_modelo: idInexistente, activo: true },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 5 — ajustarPrecios() con filtro de marca y aumento (+10%)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería ajustar los precios por porcentaje de los zapatos filtrados por marca', async () => {
    const dto: AjustarPreciosDto = {
      porcentaje: 10,
      marca: 'Nike',
    };

    const zapatosEncontrados = [
      { id_modelo: 1, nombre_modelo: 'Air Max 90', precio_lista: 100000, activo: true },
    ];

    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue(zapatosEncontrados);
    mockPrismaService.modelos_zapatos.update.mockReturnValue({ fakeUpdate: true });

    const resultado = await service.ajustarPrecios(dto);

    // 100000 * 1.10 = 110000
    expect(resultado).toEqual({
      message: 'Precios ajustados con éxito (+10%)',
      zapatosModificados: 1,
    });
    expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
      where: { id_modelo: 1 },
      data: { precio_lista: 110000 },
    });
    expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 6 — ajustarPrecios() cuando no se encuentran zapatos que coincidan
  // ───────────────────────────────────────────────────────────────────────────
  it('debería informar que no hubo coincidencias cuando findMany no devuelve resultados', async () => {
    const dto: AjustarPreciosDto = {
      porcentaje: -15,
      marca: 'MarcaInexistente',
    };

    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue([]);

    const resultado = await service.ajustarPrecios(dto);

    expect(resultado).toEqual({
      message: 'No se encontraron zapatos activos que coincidan con los criterios seleccionados',
      zapatosModificados: 0,
    });
    expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 7 — update() modificando datos comerciales (nombre, precio, etc.)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería actualizar los datos comerciales de un zapato correctamente', async () => {
    const idZapato = 5;
    const zapatoExistente = {
      id_modelo: idZapato,
      nombre_modelo: 'Air Force 1',
      precio_lista: 80000,
      activo: true,
    };
    const datosActualizados = {
      nombre_modelo: 'Air Force 1 Retro',
      precio_lista: 95000,
    };
    const zapatoActualizado = {
      ...zapatoExistente,
      ...datosActualizados,
    };

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(zapatoExistente);
    mockPrismaService.modelos_zapatos.update.mockResolvedValue(zapatoActualizado);

    const resultado = await service.update(idZapato, datosActualizados);

    expect(resultado.nombre_modelo).toBe('Air Force 1 Retro');
    expect(resultado.precio_lista).toBe(95000);
    expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
      where: { id_modelo: idZapato },
      data: datosActualizados,
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 8 — activar() reactivando un modelo de zapato inactivo
  // ───────────────────────────────────────────────────────────────────────────
  it('debería reactivar un zapato inactivo cambiando su bandera a activo: true', async () => {
    const idZapato = 5;
    const zapatoInactivoEnBD = {
      id_modelo: idZapato,
      nombre_modelo: 'Air Force 1',
      activo: false,
    };
    const zapatoReactivado = {
      ...zapatoInactivoEnBD,
      activo: true,
    };

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(zapatoInactivoEnBD);
    mockPrismaService.modelos_zapatos.update.mockResolvedValue(zapatoReactivado);

    const resultado = await service.activar(idZapato);

    expect(resultado.activo).toBe(true);
    expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
      where: { id_modelo: idZapato },
      data: { activo: true },
    });
  });

  it('debería lanzar NotFoundException al intentar reactivar un zapato que no existe', async () => {
    const idInexistente = 999;
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(null);

    await expect(service.activar(idInexistente)).rejects.toThrow(NotFoundException);
    await expect(service.activar(idInexistente)).rejects.toThrow(
      `El zapato con id ${idInexistente} no fue encontrado`,
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 9 — ajustarPrecios() con porcentaje 0%
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar BadRequestException si el porcentaje de ajuste es 0%', async () => {
    const dto: AjustarPreciosDto = { porcentaje: 0 };

    await expect(service.ajustarPrecios(dto)).rejects.toThrow(BadRequestException);
    await expect(service.ajustarPrecios(dto)).rejects.toThrow(
      'El porcentaje no puede ser 0% (no generaría ningún cambio).',
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 10 — findOne() exitoso
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar el zapato cuando existe en la base de datos y está activo', async () => {
    // 1. ARRANGE
    const idZapato = 1;
    const zapatoMock = {
      id_modelo: idZapato,
      nombre_modelo: 'Air Max 90',
      precio_lista: 89999,
      activo: true,
    };
    mockPrismaService.modelos_zapatos.findFirst.mockResolvedValue(zapatoMock);

    // 2. ACT
    const resultado = await service.findOne(idZapato);

    // 3. ASSERT
    expect(resultado).toEqual(zapatoMock);
    expect(mockPrismaService.modelos_zapatos.findFirst).toHaveBeenCalledWith({
      where: { id_modelo: idZapato, activo: true },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 11 — remove() borrado lógico
  // ───────────────────────────────────────────────────────────────────────────
  it('debería realizar el borrado lógico cambiando la bandera a activo: false', async () => {
    // 1. ARRANGE
    const idZapato = 2;
    const zapatoActivo = {
      id_modelo: idZapato,
      nombre_modelo: 'Superstar',
      activo: true,
    };
    const zapatoInactivado = {
      ...zapatoActivo,
      activo: false,
    };

    mockPrismaService.modelos_zapatos.findFirst.mockResolvedValue(zapatoActivo);
    mockPrismaService.modelos_zapatos.update.mockResolvedValue(zapatoInactivado);

    // 2. ACT
    const resultado = await service.remove(idZapato);

    // 3. ASSERT
    expect(resultado.activo).toBe(false);
    expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
      where: { id_modelo: idZapato },
      data: { activo: false },
    });
  });

  it('debería lanzar NotFoundException al intentar borrar un zapato que no existe o ya está inactivo', async () => {
    // 1. ARRANGE
    const idInexistente = 999;
    mockPrismaService.modelos_zapatos.findFirst.mockResolvedValue(null);

    // 2. ACT & 3. ASSERT
    await expect(service.remove(idInexistente)).rejects.toThrow(NotFoundException);
    expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 12 — update() errores y casos borde
  // ───────────────────────────────────────────────────────────────────────────
  it('debería lanzar NotFoundException al intentar actualizar un zapato que no existe físicamente', async () => {
    // 1. ARRANGE
    const idInexistente = 999;
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(null);

    // 2. ACT & 3. ASSERT
    await expect(service.update(idInexistente, { nombre_modelo: 'Fantasma' })).rejects.toThrow(NotFoundException);
    expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();
  });

  it('debería lanzar ConflictException en update() si el nuevo nombre colisiona para la misma marca (P2002)', async () => {
    // 1. ARRANGE
    const idZapato = 3;
    const zapatoExistente = { id_modelo: idZapato, nombre_modelo: 'Classic', id_marca: 1 };
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(zapatoExistente);

    const errorP2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '7.0.0',
    });
    mockPrismaService.modelos_zapatos.update.mockRejectedValue(errorP2002);

    // 2. ACT & 3. ASSERT
    await expect(service.update(idZapato, { nombre_modelo: 'Air Max 90' })).rejects.toThrow(ConflictException);
    await expect(service.update(idZapato, { nombre_modelo: 'Air Max 90' })).rejects.toThrow(
      'Ya existe un modelo llamado "Air Max 90" para esa marca',
    );
  });

  it('debería relanzar cualquier error inesperado en update() que no sea P2002', async () => {
    // 1. ARRANGE
    const idZapato = 4;
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue({ id_modelo: idZapato });
    mockPrismaService.modelos_zapatos.update.mockRejectedValue(new Error('Connection lost'));

    // 2. ACT & 3. ASSERT
    await expect(service.update(idZapato, { precio_lista: 50000 })).rejects.toThrow('Connection lost');
  });

  it('debería relanzar cualquier error inesperado en create() que no sea P2002', async () => {
    // 1. ARRANGE
    mockPrismaService.modelos_zapatos.create.mockRejectedValue(new Error('DB unreachable'));

    // 2. ACT & 3. ASSERT
    await expect(
      service.create({
        nombre_modelo: 'Test',
        id_marca: 1,
        id_categoria: 1,
        precio_lista: 1000,
      }),
    ).rejects.toThrow('DB unreachable');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 13 — findAll() con filtros de búsqueda combinados (search, precios, IDs)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería aplicar filtros de búsqueda por término search, IDs exactos y rango de precios', async () => {
    // 1. ARRANGE
    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue([]);
    mockPrismaService.modelos_zapatos.count.mockResolvedValue(0);

    // 2. ACT
    await service.findAll({
      search: 'Running',
      id_marca: 5,
      id_categoria: 8,
      precioMin: 30000,
      precioMax: 80000,
      page: 2,
      limit: 10,
    });

    // 3. ASSERT
    expect(mockPrismaService.modelos_zapatos.findMany).toHaveBeenCalledWith({
      skip: 10,
      take: 10,
      where: {
        marca_activa: true,
        categoria_activa: true,
        precio_lista: { gte: 30000, lte: 80000 },
        id_marca: 5,
        id_categoria: 8,
        nombre_modelo: { contains: 'Running' },
      },
      include: {
        marcas: { select: { nombre_marca: true } },
        categorias: { select: { nombre_categoria: true } },
      },
    });
  });

  it('debería aplicar filtros por nombre de marca y categoría cuando no se proporcionan sus IDs', async () => {
    // 1. ARRANGE
    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue([]);
    mockPrismaService.modelos_zapatos.count.mockResolvedValue(0);

    // 2. ACT
    await service.findAll({
      marca: 'Nike',
      categoria: 'Urbana',
    });

    // 3. ASSERT
    expect(mockPrismaService.modelos_zapatos.findMany).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      where: {
        marca_activa: true,
        categoria_activa: true,
        precio_lista: {},
        marcas: { nombre_marca: { contains: 'Nike' } },
        categorias: { nombre_categoria: { contains: 'Urbana' } },
      },
      include: {
        marcas: { select: { nombre_marca: true } },
        categorias: { select: { nombre_categoria: true } },
      },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 14 — ajustarPrecios() con descuento y filtros combinados
  // ───────────────────────────────────────────────────────────────────────────
  it('debería aplicar un descuento porcentual (-15%) con filtros de categoría y precio', async () => {
    // 1. ARRANGE
    const dto: AjustarPreciosDto = {
      porcentaje: -15,
      categoria: 'Running',
      id_marca: 2,
      id_categoria: 3,
      precioMin: 20000,
      precioMax: 50000,
    };

    const zapatos = [
      { id_modelo: 10, precio_lista: 40000, activo: true },
    ];
    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue(zapatos);
    mockPrismaService.modelos_zapatos.update.mockResolvedValue({});

    // 2. ACT
    const resultado = await service.ajustarPrecios(dto);

    // 3. ASSERT: 40000 * 0.85 = 34000
    expect(resultado).toEqual({
      message: 'Precios ajustados con éxito (-15%)',
      zapatosModificados: 1,
    });
    expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
      where: { id_modelo: 10 },
      data: { precio_lista: 34000 },
    });
  });
});
