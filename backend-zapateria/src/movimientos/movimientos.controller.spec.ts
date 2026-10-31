import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MovimientosController } from './movimientos.controller.js';
import { MovimientosService } from './movimientos.service.js';
import { CreateMovimientoDto } from './dto/create-movimiento.dto.js';
import { FilterMovimientosDto } from './dto/filter-movimientos.dto.js';
import { movimientos_stock_tipo } from '@prisma/client';

describe('MovimientosController (Unit Tests)', () => {
  let controller: MovimientosController;
  let service: MovimientosService;

  const mockMovimientosService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    findByInventario: vi.fn(),
    findByModelo: vi.fn(),
    findByMarca: vi.fn(),
    findByCategoria: vi.fn(),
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
    service = module.get<MovimientosService>(MovimientosService);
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
    const dto: CreateMovimientoDto = {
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
  // GET /movimientos/inventario/:id_inventario
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findByInventario con el ID de inventario', async () => {
    // 1. ARRANGE
    const idInventario = 5;
    const movimientos = [{ id_movimiento: 1, id_inventario: idInventario, cantidad: 3 }];
    mockMovimientosService.findByInventario.mockResolvedValue(movimientos);

    // 2. ACT
    const resultado = await controller.findByInventario(idInventario);

    // 3. ASSERT
    expect(resultado).toEqual(movimientos);
    expect(mockMovimientosService.findByInventario).toHaveBeenCalledWith(idInventario);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /movimientos/modelo/:id_modelo
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findByModelo con el ID de modelo', async () => {
    // 1. ARRANGE
    const idModelo = 2;
    const movimientos = [{ id_movimiento: 2, cantidad: 4 }];
    mockMovimientosService.findByModelo.mockResolvedValue(movimientos);

    // 2. ACT
    const resultado = await controller.findByModelo(idModelo);

    // 3. ASSERT
    expect(resultado).toEqual(movimientos);
    expect(mockMovimientosService.findByModelo).toHaveBeenCalledWith(idModelo);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /movimientos/marca/:id_marca
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findByMarca con el ID de marca', async () => {
    // 1. ARRANGE
    const idMarca = 3;
    const movimientos = [{ id_movimiento: 3, cantidad: 8 }];
    mockMovimientosService.findByMarca.mockResolvedValue(movimientos);

    // 2. ACT
    const resultado = await controller.findByMarca(idMarca);

    // 3. ASSERT
    expect(resultado).toEqual(movimientos);
    expect(mockMovimientosService.findByMarca).toHaveBeenCalledWith(idMarca);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /movimientos/categoria/:id_categoria
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findByCategoria con el ID de categoría', async () => {
    // 1. ARRANGE
    const idCategoria = 4;
    const movimientos = [{ id_movimiento: 4, cantidad: 12 }];
    mockMovimientosService.findByCategoria.mockResolvedValue(movimientos);

    // 2. ACT
    const resultado = await controller.findByCategoria(idCategoria);

    // 3. ASSERT
    expect(resultado).toEqual(movimientos);
    expect(mockMovimientosService.findByCategoria).toHaveBeenCalledWith(idCategoria);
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
