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
 *   3. Enrutamiento y Controladores (ZapatosController, StockController, MovimientosController).
 *   4. Lógica de Dominio y Negocio (Servicios, validaciones y transacciones atómicas).
 *   5. Acceso a Datos y ORM (PrismaClient con PrismaMariaDb adapter).
 *   6. Motor Físico de Base de Datos (MySQL / MariaDB real, aplicando restricciones
 *      físicas como FOREIGN KEYs, UNIQUE KEYs y CHECK (stock_actual >= 0)).
 * ============================================================================
 */

import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { hashPassword } from '../src/auth/utils/crypto.util.js';

describe('Zapatería — Flujos Integrales & Concurrencia de Stock (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  // Variables para fixtures de prueba
  let testMarcaId: number;
  let testCategoriaId: number;
  let testZapatoId: number;
  let testUsuarioId: number;
  let authToken: string;
  const uniqueSuffix = Date.now();
  const shortSuffix = String(uniqueSuffix).slice(-4);
  const testModeloNombre = `Air Max E2E ${uniqueSuffix}`;
  const testUsername = `UsrE2E${shortSuffix}`;
  const testPassword = ` E2e${shortSuffix} `.trim();

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Replicamos el pipeline global idéntico a src/main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();

    prisma = app.get(PrismaService);

    const usuario = await prisma.usuarios.create({
      data: {
        username: testUsername,
        password_hash: hashPassword(testPassword),
        nombre: 'Usuario E2E',
        activo: true,
      },
    });
    testUsuarioId = usuario.id_usuario;

    // Obtenemos un token JWT real iniciando sesión con el usuario de prueba
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        username: testUsername,
        password: testPassword,
      })
      .expect(200);

    authToken = loginRes.body.access_token;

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
    // Limpieza completa en orden inverso de claves foráneas para no dejar basura en MySQL
    try {
      if (testMarcaId) {
        await prisma.movimientos_stock.deleteMany({
          where: {
            inventario_talles: {
              modelos_zapatos: { id_marca: testMarcaId },
            },
          },
        });
        await prisma.inventario_talles.deleteMany({
          where: {
            modelos_zapatos: { id_marca: testMarcaId },
          },
        });
        await prisma.modelos_zapatos.deleteMany({
          where: { id_marca: testMarcaId },
        });
      }

      if (testCategoriaId) {
        await prisma.categorias.delete({
          where: { id_categoria: testCategoriaId },
        });
      }

      if (testMarcaId) {
        await prisma.marcas.delete({
          where: { id_marca: testMarcaId },
        });
      }

      if (testUsuarioId) {
        await prisma.usuarios.delete({
          where: { id_usuario: testUsuarioId },
        });
      }
    } catch (error) {
      console.warn('Advertencia durante la limpieza E2E:', error);
    }

    await app.close();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 0: Protección de Rutas con JWT (401 Unauthorized sin token)
  // ───────────────────────────────────────────────────────────────────────────
  it('0. Seguridad JWT: bloquea peticiones sin token con 401 Unauthorized', async () => {
    await request(app.getHttpServer()).get('/zapatos').expect(401);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 1: Happy Path (Creación exitosa)
  // ───────────────────────────────────────────────────────────────────────────
  it('1. Happy Path: POST /zapatos crea un nuevo modelo de calzado (201 Created)', async () => {
    const payload = {
      nombre_modelo: `  ${testModeloNombre}  `, // Verifica también que @Trim() recorta espacios
      id_marca: testMarcaId,
      id_categoria: testCategoriaId,
      precio_lista: 95000,
    };

    const response = await request(app.getHttpServer())
      .post('/zapatos')
      .set('Authorization', `Bearer ${authToken}`)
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
    const duplicatePayload = {
      nombre_modelo: testModeloNombre,
      id_marca: testMarcaId,
      id_categoria: testCategoriaId,
      precio_lista: 110000,
    };

    const response = await request(app.getHttpServer())
      .post('/zapatos')
      .set('Authorization', `Bearer ${authToken}`)
      .send(duplicatePayload)
      .expect(409);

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
      .set('Authorization', `Bearer ${authToken}`)
      .query({ page: 1, limit: 5 })
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeLessThanOrEqual(5);
    expect(response.body.meta).toBeDefined();
    expect(typeof response.body.meta.total).toBe('number');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 4: Regla de Seguridad de Paginación (Tope máximo de 100)
  // ───────────────────────────────────────────────────────────────────────────
  it('4. Seguridad de Paginación: GET /zapatos?limit=150 es interceptado por ValidationPipe con 400 Bad Request', async () => {
    const response = await request(app.getHttpServer())
      .get('/zapatos')
      .set('Authorization', `Bearer ${authToken}`)
      .query({ limit: 150 })
      .expect(400);

    expect(response.body.message).toContain(
      'El límite máximo de resultados por página es de 100',
    );
    expect(response.body.error).toBe('Bad Request');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 5: Inactivación lógica (PATCH /inactivar) y reactivación (PATCH /activar)
  // ───────────────────────────────────────────────────────────────────────────
  it('5. Ciclo lógico: PATCH /zapatos/:id/inactivar da de baja lógica y PATCH /zapatos/:id/activar reactiva', async () => {
    await request(app.getHttpServer())
      .patch(`/zapatos/${testZapatoId}/inactivar`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/zapatos/${testZapatoId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(404);

    const resReactivar = await request(app.getHttpServer())
      .patch(`/zapatos/${testZapatoId}/activar`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    expect(resReactivar.body.activo).toBe(true);

    const resGet = await request(app.getHttpServer())
      .get(`/zapatos/${testZapatoId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);
    expect(resGet.body.activo).toBe(true);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ESCENARIO 6: Hard Delete seguro (DELETE /zapatos/:id) + Concurrencia real de SALIDA
  // ───────────────────────────────────────────────────────────────────────────
  it('6. Concurrencia real: bloquea DELETE de modelo con talles (409) e impide stock negativo ante 6 SALIDAs paralelas', async () => {
    // 6.1 Borrado físico permitido en un modelo cargado por error SIN talles
    const resErroneo = await request(app.getHttpServer())
      .post('/zapatos')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        nombre_modelo: `Erroneo E2E ${uniqueSuffix}`,
        id_marca: testMarcaId,
        id_categoria: testCategoriaId,
        precio_lista: 50000,
      })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/zapatos/${resErroneo.body.id_modelo}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    // 6.2 Registramos un talle en el modelo principal -> DELETE físico debe bloquearse con 409
    const resStock = await request(app.getHttpServer())
      .post('/stock')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ id_modelo: testZapatoId, talle: 42 })
      .expect(201);

    const idInventario = resStock.body.id_inventario;

    await request(app.getHttpServer())
      .delete(`/zapatos/${testZapatoId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(409);

    // 6.3 Ingresamos 5 unidades físicas
    await request(app.getHttpServer())
      .post('/movimientos')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        id_inventario: idInventario,
        tipo: 'INGRESO',
        cantidad: 5,
        observacion: 'Seed concurrencia E2E',
      })
      .expect(201);

    // 6.4 Disparamos 6 ventas simultáneas de 5 unidades cada una contra MySQL real
    const respuestas = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(app.getHttpServer())
          .post('/movimientos')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            id_inventario: idInventario,
            tipo: 'SALIDA',
            cantidad: 5,
            observacion: 'Carrera E2E',
          }),
      ),
    );

    const codigos = respuestas.map((r) => r.status);
    expect(codigos.filter((c) => c === 201)).toHaveLength(1);
    expect(codigos.filter((c) => c === 400)).toHaveLength(5);

    // El stock final debe quedar exactamente en 0 (jamás negativo)
    const stockFinal = await request(app.getHttpServer())
      .get(`/stock/${idInventario}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);
    expect(stockFinal.body.stock_actual).toBe(0);
  });
});
