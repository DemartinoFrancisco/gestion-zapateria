/**
 * ============================================================================
 * GUÍA Y DOCUMENTACIÓN DEL ENFOQUE DE TESTING E2E (End-to-End)
 * ============================================================================
 * 
 * ¿QUÉ EVALÚAN LOS TESTS E2E EN ESTE PROYECTO?
 * Los tests End-to-End evalúan el flujo completo de una petición HTTP atravesando
 * todas las capas de la arquitectura real:
 *   1. Capa de Red / Transporte (Supertest emulando peticiones HTTP).
 *   2. Pipeline de NestJS (ValidationPipe global, transformación de tipos, whitelist).
 *   3. Enrutamiento y Controladores (ZapatosController, mapeo de rutas y DTOs).
 *   4. Lógica de Dominio y Negocio (ZapatosService, validaciones de existencia).
 *   5. Acceso a Datos y ORM (PrismaClient con PrismaMariaDb adapter).
 *   6. Motor Físico de Base de Datos (MySQL / MariaDB real, aplicando restricciones
 *      físicas como FOREIGN KEYs y la restricción compuesta UNIQUE KEY modelo_marca_unico).
 * 
 * ¿POR QUÉ PROBAMOS RUTAS CRÍTICAS EN LUGAR DE TODAS LAS COMBINACIONES POSIBLES?
 * Probar cada rama o combinación posible (exhaustividad combinatorial) corresponde a
 * las pruebas unitarias y de integración de componentes aislados (que son rápidas y baratas).
 * Los tests E2E son costosos en tiempo de ejecución y recursos porque tocan red y base
 * de datos física. Por lo tanto, el estándar de la industria es aplicar la "Pirámide
 * de Testing": usar E2E para blindar exclusivamente los "caminos críticos" de valor:
 *   - El camino feliz principal (Happy Path).
 *   - Las reglas de negocio donde la integridad física de los datos no puede fallar.
 *   - Los puntos de frontera de red (como la deserialización de parámetros en la URL).
 * 
 * Básicamente, los test e2e prueban que la aplicación funcione de punta a punta, mientras que los test unitarios prueban que cada pieza individual funcione correctamente.
 * ============================================================================
 */

import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('ZapatosController (E2E) - Pruebas con Base de Datos Real', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  // Variables para fixtures de prueba
  let testMarcaId: number;
  let testCategoriaId: number;
  let testZapatoId: number;
  const uniqueSuffix = Date.now();
  const testModeloNombre = `Air Max E2E ${uniqueSuffix}`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Replicamos el pipeline global idéntico a src/main.ts para validar
    // transformación (@Type, @Transform), descarte de campos y validación estricta.
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();

    // Obtenemos el PrismaService para preparar y limpiar los datos de prueba
    prisma = app.get(PrismaService);

    // Creamos una Marca y Categoría aisladas para garantizar integridad referencial (FK)
    const marca = await prisma.marcas.create({
      data: { nombre_marca: `Marca_E2E_${uniqueSuffix}` },
    });
    testMarcaId = marca.id_marca;

    const categoria = await prisma.categorias.create({
      data: { nombre_categoria: `Cat_E2E_${uniqueSuffix}` },
    });
    testCategoriaId = categoria.id_categoria;
  }, 30000);

  afterAll(async () => {
    // Limpieza completa de los registros creados durante la prueba
    // Garantiza que la base de datos quede exactamente en el mismo estado inicial
    try {
      // 1. Borramos los modelos de prueba creados
      await prisma.modelos_zapatos.deleteMany({
        where: { id_marca: testMarcaId },
      });

      // 2. Borramos la categoría de prueba
      if (testCategoriaId) {
        await prisma.categorias.delete({
          where: { id_categoria: testCategoriaId },
        });
      }

      // 3. Borramos la marca de prueba
      if (testMarcaId) {
        await prisma.marcas.delete({
          where: { id_marca: testMarcaId },
        });
      }
    } catch (error) {
      console.warn('Advertencia durante la limpieza E2E:', error);
    }

    await app.close();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 1: Happy Path (Creación exitosa)
  // ───────────────────────────────────────────────────────────────────────────
  it('1. Happy Path: POST /zapatos crea un nuevo modelo de calzado (201 Created)', async () => {
    const payload = {
      nombre_modelo: testModeloNombre,
      id_marca: testMarcaId,
      id_categoria: testCategoriaId,
      precio_lista: 95000,
    };

    const response = await request(app.getHttpServer())
      .post('/zapatos')
      .send(payload)
      .expect(201);

    expect(response.body).toBeDefined();
    expect(response.body.id_modelo).toBeTypeOf('number');
    testZapatoId = response.body.id_modelo;
    expect(response.body.nombre_modelo).toBe(testModeloNombre);
    expect(response.body.id_marca).toBe(testMarcaId);
    expect(response.body.activo).toBe(true);
    expect(Number(response.body.precio_lista)).toBe(95000);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 2: Regla de Negocio / Escudo de DB (Violación de Clave Compuesta)
  // ───────────────────────────────────────────────────────────────────────────
  it('2. Escudo de DB: POST /zapatos rechaza modelo duplicado en la misma marca con 409 Conflict', async () => {
    // Intentamos registrar exactamente el mismo nombre_modelo para el mismo id_marca
    const duplicatePayload = {
      nombre_modelo: testModeloNombre,
      id_marca: testMarcaId,
      id_categoria: testCategoriaId,
      precio_lista: 110000,
    };

    const response = await request(app.getHttpServer())
      .post('/zapatos')
      .send(duplicatePayload)
      .expect(409); // 409 Conflict capturado de P2002

    // Verificamos que el mensaje sea el semántico programado en el servicio
    expect(response.body.message).toContain(
      `Ya existe un modelo llamado "${testModeloNombre}" para esa marca`,
    );
    expect(response.body.error).toBe('Conflict');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 3: Paginación / Filtro de Red (Conversión y validación de URL)
  // ───────────────────────────────────────────────────────────────────────────
  it('3. Filtro de Red: GET /zapatos?page=1&limit=5 procesa y valida los query params en la URL (200 OK)', async () => {
    const response = await request(app.getHttpServer())
      .get('/zapatos')
      .query({ page: 1, limit: 5 })
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    // Debe respetar el límite máximo solicitado
    expect(response.body.data.length).toBeLessThanOrEqual(5);
    expect(response.body.meta).toBeDefined();
    expect(typeof response.body.meta.total).toBe('number');

    // Verificamos que los objetos traigan las relaciones incluidas (include marcas, categorias)
    if (response.body.data.length > 0) {
      const primerZapato = response.body.data[0];
      expect(primerZapato).toHaveProperty('id_modelo');
      expect(primerZapato).toHaveProperty('nombre_modelo');
      expect(primerZapato).toHaveProperty('marcas');
      expect(primerZapato).toHaveProperty('categorias');
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 4: Regla de Seguridad de Paginación (Tope máximo de 100)
  // ───────────────────────────────────────────────────────────────────────────
  it('4. Seguridad de Paginación: GET /zapatos?limit=150 es interceptado por ValidationPipe con 400 Bad Request', async () => {
    const response = await request(app.getHttpServer())
      .get('/zapatos')
      .query({ limit: 150 })
      .expect(400);

    expect(response.body.message).toContain(
      'El límite máximo de resultados por página es de 100',
    );
    expect(response.body.error).toBe('Bad Request');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 5: Reactivación explícita PATCH /zapatos/:id/activar
  // ───────────────────────────────────────────────────────────────────────────
  it('5. Reactivación explícita: DELETE /zapatos/:id inactiva y PATCH /zapatos/:id/activar reactiva', async () => {
    // 1. Inactivamos con DELETE (borrado lógico: activo = false)
    await request(app.getHttpServer())
      .delete(`/zapatos/${testZapatoId}`)
      .expect(200);

    // Verificamos que findOne (GET /zapatos/:id) devuelva 404 porque está inactivo
    await request(app.getHttpServer())
      .get(`/zapatos/${testZapatoId}`)
      .expect(404);

    // 2. Reactivamos
    const resReactivar = await request(app.getHttpServer())
      .patch(`/zapatos/${testZapatoId}/activar`)
      .expect(200);

    expect(resReactivar.body.activo).toBe(true);

    // 3. Verificamos que vuelva a ser accesible por GET /zapatos/:id
    const resGet = await request(app.getHttpServer())
      .get(`/zapatos/${testZapatoId}`)
      .expect(200);
    expect(resGet.body.activo).toBe(true);
  });
});
