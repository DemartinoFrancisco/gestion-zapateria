import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StockController } from './stock.controller.js';
import { StockService } from './stock.service.js';
import { CreateStockDto } from './dto/create-stock.dto.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';

describe('StockController (Unit Tests)', () => {
  let controller: StockController;
  let service: StockService;

  const mockStockService = {
    create: vi.fn(),
    findAll: vi.fn(),
    findByModelo: vi.fn(),
    findOne: vi.fn(),
    remove: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StockController],
      providers: [
        {
          provide: StockService,
          useValue: mockStockService,
        },
      ],
    }).compile();

    controller = module.get<StockController>(StockController);
    service = module.get<StockService>(StockService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('debería estar definido el controlador', () => {
    expect(controller).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // POST /stock: Registrar Talle
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.create con el DTO recibido y retornar el registro creado', async () => {
    // 1. ARRANGE
    const dto: CreateStockDto = { id_modelo: 1, talle: 42 };
    const stockCreado = { id_inventario: 1, id_modelo: 1, talle: 42, stock_actual: 0 };
    mockStockService.create.mockResolvedValue(stockCreado);

    // 2. ACT
    const resultado = await controller.create(dto);

    // 3. ASSERT
    expect(resultado).toEqual(stockCreado);
    expect(mockStockService.create).toHaveBeenCalledWith(dto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /stock: Listar inventario con paginación
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findAll con los parámetros de paginación', async () => {
    // 1. ARRANGE
    const paginacionDto: PaginacionDto = { page: 1, limit: 10 };
    const respuestaEsperada = {
      data: [{ id_inventario: 1, talle: 42, stock_actual: 5 }],
      meta: { total: 1, page: 1, lastPage: 1 },
    };
    mockStockService.findAll.mockResolvedValue(respuestaEsperada);

    // 2. ACT
    const resultado = await controller.findAll(paginacionDto);

    // 3. ASSERT
    expect(resultado).toEqual(respuestaEsperada);
    expect(mockStockService.findAll).toHaveBeenCalledWith(paginacionDto);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /stock/modelo/:id_modelo: Consultar talles de un modelo
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findByModelo con el ID numérico del modelo', async () => {
    // 1. ARRANGE
    const idModelo = 2;
    const talles = [{ id_inventario: 1, id_modelo: idModelo, talle: 40, stock_actual: 4 }];
    mockStockService.findByModelo.mockResolvedValue(talles);

    // 2. ACT
    const resultado = await controller.findByModelo(idModelo);

    // 3. ASSERT
    expect(resultado).toEqual(talles);
    expect(mockStockService.findByModelo).toHaveBeenCalledWith(idModelo);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /stock/:id: Consultar registro de inventario por ID
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.findOne con el ID numérico de inventario', async () => {
    // 1. ARRANGE
    const id = 1;
    const stock = { id_inventario: id, id_modelo: 1, talle: 42, stock_actual: 8 };
    mockStockService.findOne.mockResolvedValue(stock);

    // 2. ACT
    const resultado = await controller.findOne(id);

    // 3. ASSERT
    expect(resultado).toEqual(stock);
    expect(mockStockService.findOne).toHaveBeenCalledWith(id);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // DELETE /stock/:id: Eliminar registro de inventario (Safe Hard Delete)
  // ───────────────────────────────────────────────────────────────────────────
  it('debería invocar a service.remove con el ID numérico', async () => {
    // 1. ARRANGE
    const id = 1;
    const stockBorrado = { id_inventario: id, id_modelo: 1, talle: 42, stock_actual: 0 };
    mockStockService.remove.mockResolvedValue(stockBorrado);

    // 2. ACT
    const resultado = await controller.remove(id);

    // 3. ASSERT
    expect(resultado).toEqual(stockBorrado);
    expect(mockStockService.remove).toHaveBeenCalledWith(id);
  });
});

