import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ZapatosService } from './zapatos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateZapatoDto } from './dto/create-zapato.dto.js';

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
    create:    vi.fn(),
    findMany:  vi.fn(),
    findFirst: vi.fn(),
    update:    vi.fn(),
  },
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
  // CASO 2 — findAll() — solo registros activos en la BD
  // Escenario base: todos los registros están activos.
  // Verifica que el servicio envíe el filtro `{ activo: true }` a Prisma
  // y reenvíe sin modificar la lista que Prisma retorna.
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar todos los zapatos cuando todos están activos en la BD', async () => {
    // ARRANGE ─────────────────────────────────────────────────────────────────
    const zapatosActivos = [
      { id_modelo: 1, nombre_modelo: 'Air Max 90',   precio_lista: 89999, activo: true },
      { id_modelo: 2, nombre_modelo: 'Chuck Taylor', precio_lista: 54999, activo: true },
    ];

    // El mock simula que Prisma ya aplicó el WHERE y devuelve solo los activos
    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue(zapatosActivos);

    // ACT ─────────────────────────────────────────────────────────────────────
    const resultado = await service.findAll();

    // ASSERT ──────────────────────────────────────────────────────────────────
    expect(resultado).toHaveLength(2);
    expect(resultado).toEqual(zapatosActivos);

    // El servicio DEBE haber enviado el filtro de borrado lógico a Prisma
    expect(mockPrismaService.modelos_zapatos.findMany).toHaveBeenCalledWith({
      where: { activo: true },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 3 — findAll() — BD con registros mixtos (activo true y false)
  // Escenario realista: hay zapatos dados de baja lógica (activo: false).
  // Verifica que el filtro `{ activo: true }` del servicio excluya los
  // inactivos y devuelva únicamente el zapato disponible.
  //
  // ───────────────────────────────────────────────────────────────────────────
  it('debería retornar solo el zapato activo cuando la BD contiene un zapato activo y uno inactivo', async () => {
    // ARRANGE ─────────────────────────────────────────────────────────────────
    const zapatoActivo   = { id_modelo: 1, nombre_modelo: 'Air Max 90',        precio_lista: 89999, activo: true  };
    const zapatoInactivo = { id_modelo: 2, nombre_modelo: 'Modelo Dado de Baja', precio_lista: 49999, activo: false };

    // El mock simula lo que Prisma devolvería con WHERE activo = true:
    // solo el registro activo, como si el inactivo no existiera para la query
    mockPrismaService.modelos_zapatos.findMany.mockResolvedValue([zapatoActivo]);

    // ACT ─────────────────────────────────────────────────────────────────────
    const resultado = await service.findAll();

    // ASSERT ──────────────────────────────────────────────────────────────────
    // 1. Solo llega 1 resultado (el activo); el inactivo fue filtrado por Prisma
    expect(resultado).toHaveLength(1);

    // 2. El único resultado es el zapato activo
    expect(resultado[0]).toEqual(zapatoActivo);

    // 3. El zapato inactivo NO debe aparecer en la respuesta
    expect(resultado).not.toContainEqual(zapatoInactivo);

    // 4. Confirmamos que el servicio sí le pidió a Prisma filtrar por activo
    expect(mockPrismaService.modelos_zapatos.findMany).toHaveBeenCalledWith({
      where: { activo: true },
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 3 — findOne() con id inexistente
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
});
