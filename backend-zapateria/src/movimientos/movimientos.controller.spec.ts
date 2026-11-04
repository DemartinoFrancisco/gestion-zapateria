import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MovimientosController } from './movimientos.controller.js';
import { MovimientosService } from './movimientos.service.js';
import { FilterMovimientosDto } from './dto/filter-movimientos.dto.js';
import { movimientos_stock_tipo } from '@prisma/client';

describe('MovimientosController (Unit Tests)', () => {
  let controller: MovimientosController;

  const mockMovimientosService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MovimientosController],
      providers: [
        {
          provide: MovimientosService,
          useValue: mockMovimientosService,
        },
      ],
    }).compile();

    controller = module.get<MovimientosController>(MovimientosController);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('debería estar definido el controlador', () => {
    expect(controller).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // POST /movimientos: Registrar Movimiento
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.create con el DTO recibido y devolver el movimiento registrado', async () => {
    // 1. ARRANGE
    const dto = {
      id_inventario: 1,
      tipo: movimientos_stock_tipo.INGRESO,
      cantidad: 10,
      observacion: 'Ingreso inicial',
    };
    const movimientoCreado = { id_movimiento: 1, ...dto, fecha_hora: new Date() };
    mockMovimientosService.create.mockResolvedValue(movimientoCreado);

    // 2. ACT
    const resultado = await controller.create(dto);

    // 3. ASSERT
    expect(resultado).toEqual(movimientoCreado);
    expect(mockMovimientosService.create).toHaveBeenCalledWith(dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /movimientos: Listado general con filtros
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findAll con los filtros de auditoría', async () => {
    // 1. ARRANGE
    const filtros: FilterMovimientosDto = { tipo: movimientos_stock_tipo.INGRESO, page: 1, limit: 10 };
    const respuestaEsperada = {
      data: [{ id_movimiento: 1, tipo: movimientos_stock_tipo.INGRESO, cantidad: 10 }],
      meta: { total: 1, page: 1, lastPage: 1 },
    };
    mockMovimientosService.findAll.mockResolvedValue(respuestaEsperada);

    // 2. ACT
    const resultado = await controller.findAll(filtros);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaEsperada);
    expect(mockMovimientosService.findAll).toHaveBeenCalledWith(filtros);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /movimientos/:id
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findOne con el ID numérico de movimiento', async () => {
    // 1. ARRANGE
    const id = 10;
    const movimiento = { id_movimiento: id, tipo: movimientos_stock_tipo.INGRESO, cantidad: 10 };
    mockMovimientosService.findOne.mockResolvedValue(movimiento);

    // 2. ACT
    const resultado = await controller.findOne(id);

    // 3. ASSERT
    expect(resultado).toEqual(movimiento);
    expect(mockMovimientosService.findOne).toHaveBeenCalledWith(id);
  });
});
