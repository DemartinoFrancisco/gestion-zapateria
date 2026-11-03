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
    delete:     vi.fn(),
    count:      vi.fn(),
  },
  marcas:           { findUnique: vi.fn() },
  categorias:       { findUnique: vi.fn() },
  inventario_talles: { count: vi.fn() },
  $executeRaw: vi.fn(),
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

    // Por defecto, marca y categoría existen y están activas
    mockPrismaService.marcas.findUnique.mockResolvedValue({ activa: true });
    mockPrismaService.categorias.findUnique.mockResolvedValue({ activa: true });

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
      data: {
        nombre_modelo: infoDadaPorElUsuario.nombre_modelo,
        id_marca: infoDadaPorElUsuario.id_marca,
        id_categoria: infoDadaPorElUsuario.id_categoria,
        precio_lista: infoDadaPorElUsuario.precio_lista,
        marca_activa: true,
        categoria_activa: true,
      },
    });
  });

  it('debería rechazar con BadRequestException si se intenta crear un zapato con una marca o categoría inactiva', async () => {
    mockPrismaService.marcas.findUnique.mockResolvedValueOnce({ activa: false });
    mockPrismaService.categorias.findUnique.mockResolvedValueOnce({ activa: true });

    await expect(
      service.create({ nombre_modelo: 'X', id_marca: 1, id_categoria: 2, precio_lista: 10 }),
    ).rejects.toThrow('No se puede crear un zapato con una marca inactiva');

    mockPrismaService.marcas.findUnique.mockResolvedValueOnce({ activa: true });
    mockPrismaService.categorias.findUnique.mockResolvedValueOnce({ activa: false });

    await expect(
      service.create({ nombre_modelo: 'X', id_marca: 1, id_categoria: 2, precio_lista: 10 }),
    ).rejects.toThrow('No se puede crear un zapato con una categoría inactiva');

    expect(mockPrismaService.modelos_zapatos.create).not.toHaveBeenCalled();
  });

  it('debería lanzar NotFoundException (no 500) si la marca o la categoría no existen', async () => {
    mockPrismaService.marcas.findUnique.mockResolvedValue(null);
    await expect(
      service.create({ nombre_modelo: 'X', id_marca: 99999, id_categoria: 2, precio_lista: 10 }),
    ).rejects.toThrow('La marca con id 99999 no existe');

    mockPrismaService.marcas.findUnique.mockResolvedValue({ activa: true });
    mockPrismaService.categorias.findUnique.mockResolvedValue(null);
    await expect(
      service.create({ nombre_modelo: 'X', id_marca: 1, id_categoria: 88888, precio_lista: 10 }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrismaService.modelos_zapatos.create).not.toHaveBeenCalled();
  });

  it('debería traducir un P2003 (FK inválida por carrera) a NotFoundException en create()', async () => {
    mockPrismaService.modelos_zapatos.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('FK failed', { code: 'P2003', clientVersion: '7.0.0' }),
    );
    await expect(
      service.create({ nombre_modelo: 'X', id_marca: 1, id_categoria: 2, precio_lista: 10 }),
    ).rejects.toThrow(NotFoundException);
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

    // El servicio NO debe incluir las banderas activo, marca_activa ni categoria_activa en el where cuando es 'Todos'
    expect(mockPrismaService.modelos_zapatos.findMany).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      where: {
        precio_lista: {},
      },
      orderBy: { id_modelo: 'asc' },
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
      orderBy: { id_modelo: 'asc' },
      include: {
        marcas:     { select: { nombre_marca:     true } },
        categorias: { select: { nombre_categoria: true } },
      },
    });
  });

  it('debería filtrar por OR (activo: false, marca_activa: false, categoria_activa: false) cuando se solicita activo: false', async () => {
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
        OR: [
          { activo: false },
          { marca_activa: false },
          { categoria_activa: false },
        ],
        precio_lista: {},
      },
      orderBy: { id_modelo: 'asc' },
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

    // Y que la query incluyó el filtro correcto (id + borrado lógico + banderas heredadas)
    expect(mockPrismaService.modelos_zapatos.findFirst).toHaveBeenCalledWith({
      where: {
        id_modelo: idInexistente,
        activo: true,
        marca_activa: true,
        categoria_activa: true,
      },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 5 — ajustarPrecios() con filtro de marca y aumento (+10%)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería ajustar los precios con UN solo UPDATE atómico (executeRaw) y reportar las filas modificadas', async () => {
    const dto: AjustarPreciosDto = {
      porcentaje: 10,
      marca: 'Nike',
    };

    mockPrismaService.$executeRaw.mockResolvedValue(1);

    const resultado = await service.ajustarPrecios(dto);

    expect(resultado).toEqual({
      message: 'Precios ajustados con éxito (+10%)',
      zapatosModificados: 1,
    });
    // Un único round-trip: sin SELECT previo ni UPDATEs individuales (adiós N+1 y lost updates)
    expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.modelos_zapatos.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();

    // El SQL parametrizado contiene el redondeo en MySQL y el porcentaje/filtro como parámetros (no concatenados)
    const extraerValores = (items: unknown[]): unknown[] =>
      items.flatMap((item) =>
        item && typeof item === 'object' && 'values' in item && Array.isArray((item as { values: unknown[] }).values)
          ? extraerValores((item as { values: unknown[] }).values)
          : [item],
      );
    const [strings, ...rawArgs] = mockPrismaService.$executeRaw.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
    const valores = extraerValores(rawArgs);
    expect(strings.join('?')).toContain('ROUND(z.precio_lista * (100 + ?) / 100, 2)');
    expect(valores[0]).toBe(10);
    expect(valores).toContain('%Nike%');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 6 — ajustarPrecios() cuando no se encuentran zapatos que coincidan
  // ───────────────────────────────────────────────────────────────────────────
  it('debería informar que no hubo coincidencias cuando el UPDATE no afecta filas', async () => {
    const dto: AjustarPreciosDto = {
      porcentaje: -15,
      marca: 'MarcaInexistente',
    };

    mockPrismaService.$executeRaw.mockResolvedValue(0);

    const resultado = await service.ajustarPrecios(dto);

    expect(resultado).toEqual({
      message: 'No se encontraron zapatos activos que coincidan con los criterios seleccionados',
      zapatosModificados: 0,
    });
  });

  it('debería escapar los comodines LIKE (% y _) del texto de marca/categoría', async () => {
    mockPrismaService.$executeRaw.mockResolvedValue(0);

    await service.ajustarPrecios({ porcentaje: 5, marca: '100%_off', categoria: 'a\\b' });

    const [, ...rawArgs] = mockPrismaService.$executeRaw.mock.calls[0] as unknown[];
    const valores = rawArgs.flatMap((item) =>
      item && typeof item === 'object' && 'values' in item && Array.isArray((item as { values: unknown[] }).values)
        ? (item as { values: unknown[] }).values
        : [item],
    );
    expect(valores).toContain('%100\\%\\_off%');
    expect(valores).toContain('%a\\\\b%');
  });

  it('debería rechazar con BadRequestException si precioMin supera a precioMax en ajustarPrecios', async () => {
    await expect(
      service.ajustarPrecios({ porcentaje: 5, precioMin: 100, precioMax: 50 }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrismaService.$executeRaw).not.toHaveBeenCalled();
  });

  it('debería traducir un error de rango/CHECK de MySQL a BadRequestException (nada se modifica)', async () => {
    mockPrismaService.$executeRaw.mockRejectedValue(
      new Error("Out of range value for column 'precio_lista' at row 1"),
    );

    await expect(service.ajustarPrecios({ porcentaje: 1000 })).rejects.toThrow(
      /fuera del rango permitido/,
    );
  });

  it('debería relanzar errores inesperados de ajustarPrecios', async () => {
    mockPrismaService.$executeRaw.mockRejectedValue(new Error('Connection lost'));

    await expect(service.ajustarPrecios({ porcentaje: 5 })).rejects.toThrow('Connection lost');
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
      marca_activa: true,
      categoria_activa: true,
    };
    const zapatoReactivado = {
      ...zapatoInactivoEnBD,
      activo: true,
    };

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue({
      marca_activa: true,
      categoria_activa: true,
    });
    mockPrismaService.modelos_zapatos.update.mockResolvedValue(zapatoReactivado);

    const resultado = await service.activar(idZapato);

    expect(resultado.activo).toBe(true);
    expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
      where: { id_modelo: idZapato },
      data: { activo: true },
    });
  });

  it('debería lanzar BadRequestException al intentar reactivar un zapato cuya marca o categoría está inactiva', async () => {
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValueOnce({
      marca_activa: false,
      categoria_activa: true,
    });
    await expect(service.activar(5)).rejects.toThrow(BadRequestException);
    expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();

    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValueOnce({
      marca_activa: true,
      categoria_activa: false,
    });
    await expect(service.activar(5)).rejects.toThrow(
      'No se puede reactivar el zapato porque su marca o categoría se encuentra inactiva. Primero reactivá la marca/categoría o editá el zapato.',
    );
    expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();
  });

  it('debería lanzar NotFoundException al intentar reactivar un zapato que no existe', async () => {
    const idInexistente = 999;
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(null);

    await expect(service.activar(idInexistente)).rejects.toThrow(NotFoundException);
    await expect(service.activar(idInexistente)).rejects.toThrow(
      `El zapato con id ${idInexistente} no fue encontrado`,
    );
  });

  it('debería traducir P2025 en update de activar() a NotFoundException y relanzar errores inesperados', async () => {
    mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue({
      marca_activa: true,
      categoria_activa: true,
    });
    mockPrismaService.modelos_zapatos.update.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: '7.0.0',
      }),
    );
    await expect(service.activar(1)).rejects.toThrow(NotFoundException);

    mockPrismaService.modelos_zapatos.update.mockRejectedValueOnce(new Error('DB error'));
    await expect(service.activar(1)).rejects.toThrow('DB error');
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
      where: {
        id_modelo: idZapato,
        activo: true,
        marca_activa: true,
        categoria_activa: true,
      },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 11 — inactivar() borrado lógico
  // ───────────────────────────────────────────────────────────────────────────
  it('debería realizar el borrado lógico cambiando la bandera a activo: false en 1 consulta', async () => {
    // 1. ARRANGE
    const idZapato = 2;
    const zapatoInactivado = {
      id_modelo: idZapato,
      nombre_modelo: 'Superstar',
      activo: false,
    };

    mockPrismaService.modelos_zapatos.update.mockResolvedValue(zapatoInactivado);

    // 2. ACT
    const resultado = await service.inactivar(idZapato);

    // 3. ASSERT
    expect(resultado.activo).toBe(false);
    expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
      where: { id_modelo: idZapato, activo: true },
      data: { activo: false },
    });
  });

  it('debería lanzar NotFoundException al intentar inactivar un zapato que no existe o ya está inactivo (P2025)', async () => {
    // 1. ARRANGE
    const idInexistente = 999;
    mockPrismaService.modelos_zapatos.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: '7.0.0',
      }),
    );

    // 2. ACT & 3. ASSERT
    await expect(service.inactivar(idInexistente)).rejects.toThrow(NotFoundException);
    await expect(service.inactivar(idInexistente)).rejects.toThrow(
      `El zapato con id ${idInexistente} no fue encontrado`,
    );
  });

  it('debería relanzar errores inesperados en inactivar()', async () => {
    mockPrismaService.modelos_zapatos.update.mockRejectedValue(new Error('DB error'));
    await expect(service.inactivar(1)).rejects.toThrow('DB error');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // eliminar() — borrado físico seguro (6.C) en 1 consulta
  // ───────────────────────────────────────────────────────────────────────────
  describe('eliminar (hard delete seguro)', () => {
    it('debería borrar físicamente un modelo sin talles en 1 sola consulta', async () => {
      const zapato = { id_modelo: 7, nombre_modelo: 'Error de carga' };
      mockPrismaService.modelos_zapatos.delete.mockResolvedValue(zapato);

      const resultado = await service.eliminar(7);

      expect(resultado).toEqual(zapato);
      expect(mockPrismaService.modelos_zapatos.delete).toHaveBeenCalledWith({ where: { id_modelo: 7 } });
    });

    it('debería traducir P2025 (modelo inexistente) a NotFoundException', async () => {
      mockPrismaService.modelos_zapatos.delete.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('gone', { code: 'P2025', clientVersion: '7.0.0' }),
      );

      await expect(service.eliminar(999)).rejects.toThrow(NotFoundException);
    });

    it('debería traducir P2003 (modelo con talles registrados en inventario) a ConflictException', async () => {
      mockPrismaService.modelos_zapatos.delete.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('FK', { code: 'P2003', clientVersion: '7.0.0' }),
      );

      await expect(service.eliminar(7)).rejects.toThrow(ConflictException);
    });

    it('debería relanzar otros errores inesperados en eliminar()', async () => {
      mockPrismaService.modelos_zapatos.delete.mockRejectedValueOnce(new Error('boom'));
      await expect(service.eliminar(7)).rejects.toThrow('boom');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // update(): sincronización de banderas, FK inválida y precioMin/precioMax en findAll
  // ───────────────────────────────────────────────────────────────────────────
  describe('update() — banderas heredadas y FKs', () => {
    const existente = { id_modelo: 5, nombre_modelo: 'Classic', id_marca: 1, id_categoria: 1 };

    it('debería re-sincronizar marca_activa: true al cambiar a una marca activa y rechazar si está inactiva', async () => {
      mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(existente);
      mockPrismaService.marcas.findUnique.mockResolvedValueOnce({ activa: false });

      await expect(service.update(5, { id_marca: 2 })).rejects.toThrow(
        'No se puede asignar una marca inactiva al zapato',
      );
      expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();

      mockPrismaService.marcas.findUnique.mockResolvedValueOnce({ activa: true });
      mockPrismaService.modelos_zapatos.update.mockResolvedValue({});

      await service.update(5, { id_marca: 2 });

      expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
        where: { id_modelo: 5 },
        data: { id_marca: 2, marca_activa: true },
      });
    });

    it('debería re-sincronizar categoria_activa: true al cambiar a una categoría activa y rechazar si está inactiva', async () => {
      mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(existente);
      mockPrismaService.categorias.findUnique.mockResolvedValueOnce({ activa: false });

      await expect(service.update(5, { id_categoria: 3 })).rejects.toThrow(
        'No se puede asignar una categoría inactiva al zapato',
      );
      expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();

      mockPrismaService.categorias.findUnique.mockResolvedValueOnce({ activa: true });
      mockPrismaService.modelos_zapatos.update.mockResolvedValue({});

      await service.update(5, { id_categoria: 3 });

      expect(mockPrismaService.modelos_zapatos.update).toHaveBeenCalledWith({
        where: { id_modelo: 5 },
        data: { id_categoria: 3, categoria_activa: true },
      });
    });

    it('debería lanzar NotFoundException si la nueva marca o categoría no existen', async () => {
      mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(existente);
      mockPrismaService.marcas.findUnique.mockResolvedValue(null);
      await expect(service.update(5, { id_marca: 99999 })).rejects.toThrow('La marca con id 99999 no existe');

      mockPrismaService.categorias.findUnique.mockResolvedValue(null);
      await expect(service.update(5, { id_categoria: 88888 })).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.modelos_zapatos.update).not.toHaveBeenCalled();
    });

    it('debería usar el nombre actual en el mensaje P2002 cuando solo se cambia la marca (antes imprimía "undefined")', async () => {
      mockPrismaService.modelos_zapatos.findUnique.mockResolvedValue(existente);
      mockPrismaService.marcas.findUnique.mockResolvedValue({ activa: true });
      mockPrismaService.modelos_zapatos.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: '7.0.0' }),
      );

      await expect(service.update(5, { id_marca: 2 })).rejects.toThrow(
        'Ya existe un modelo llamado "Classic" para esa marca',
      );
    });
  });

  it('debería rechazar con BadRequestException si precioMin supera a precioMax en findAll', async () => {
    await expect(service.findAll({ precioMin: 500, precioMax: 100 })).rejects.toThrow(BadRequestException);
    expect(mockPrismaService.modelos_zapatos.findMany).not.toHaveBeenCalled();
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
        precio_lista: { gte: 30000, lte: 80000 },
        id_marca: 5,
        id_categoria: 8,
        nombre_modelo: { contains: 'Running' },
      },
      orderBy: { id_modelo: 'asc' },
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
        precio_lista: {},
        marcas: { nombre_marca: { contains: 'Nike' } },
        categorias: { nombre_categoria: { contains: 'Urbana' } },
      },
      orderBy: { id_modelo: 'asc' },
      include: {
        marcas: { select: { nombre_marca: true } },
        categorias: { select: { nombre_categoria: true } },
      },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 14 — ajustarPrecios() con descuento y filtros combinados
  // ───────────────────────────────────────────────────────────────────────────
  it('debería aplicar un descuento porcentual (-15%) con filtros de marca/categoría (dando prioridad a IDs sobre nombres) y precio', async () => {
    // 1. ARRANGE
    const dto: AjustarPreciosDto = {
      porcentaje: -15,
      marca: 'Nike Ignorado por id_marca',
      categoria: 'Running',
      id_marca: 2,
      precioMin: 20000,
      precioMax: 50000,
    };
    mockPrismaService.$executeRaw.mockResolvedValue(4);

    // 2. ACT
    const resultado = await service.ajustarPrecios(dto);

    // 3. ASSERT
    expect(resultado).toEqual({
      message: 'Precios ajustados con éxito (-15%)',
      zapatosModificados: 4,
    });
    const [, ...rawArgs] = mockPrismaService.$executeRaw.mock.calls[0] as unknown[];
    const valores = rawArgs.flatMap((item) =>
      item && typeof item === 'object' && 'values' in item && Array.isArray((item as { values: unknown[] }).values)
        ? (item as { values: unknown[] }).values
        : [item],
    );
    expect(valores).toEqual([-15, 2, 20000, 50000, '%Running%']);
  });

  it('debería filtrar por id_categoria en ajustarPrecios omitiendo el LIKE por nombre de categoría', async () => {
    mockPrismaService.$executeRaw.mockResolvedValue(2);

    await service.ajustarPrecios({
      porcentaje: 10,
      id_categoria: 3,
      categoria: 'Running Ignorado',
    });

    const [, ...rawArgs] = mockPrismaService.$executeRaw.mock.calls[0] as unknown[];
    const valores = rawArgs.flatMap((item) =>
      item && typeof item === 'object' && 'values' in item && Array.isArray((item as { values: unknown[] }).values)
        ? (item as { values: unknown[] }).values
        : [item],
    );
    expect(valores).toEqual([10, 3]);
  });
});
