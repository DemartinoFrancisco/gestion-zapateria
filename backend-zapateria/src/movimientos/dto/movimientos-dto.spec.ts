import { describe, it, expect } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateMovimientoDto } from './create-movimiento.dto.js';
import { FilterMovimientosDto } from './filter-movimientos.dto.js';
import { movimientos_stock_tipo } from '@prisma/client';

describe('Movimientos DTOs - Validaciones y Reglas de Negocio', () => {
  describe('CreateMovimientoDto', () => {
    it('debería aceptar un DTO válido con tipo enum y cantidad positiva', async () => {
      // 1. ARRANGE
      const payload = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.INGRESO,
        cantidad: 5,
        observacion: 'Reposición de stock',
      };

      // 2. ACT
      const dto = plainToInstance(CreateMovimientoDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBe(0);
    });

    it('debería rechazar un tipo inválido que no pertenezca al enum INGRESO o SALIDA', async () => {
      // 1. ARRANGE
      const payload = {
        id_inventario: 1,
        tipo: 'AJUSTE_DESCONOCIDO',
        cantidad: 5,
      };

      // 2. ACT
      const dto = plainToInstance(CreateMovimientoDto, payload as any);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'tipo');
      expect(err?.constraints?.isEnum).toBe('El tipo de movimiento debe ser INGRESO o SALIDA');
    });

    it('debería rechazar cantidad menor a 1 o no entera', async () => {
      // 1. ARRANGE
      const payload = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.SALIDA,
        cantidad: 0,
      };

      // 2. ACT
      const dto = plainToInstance(CreateMovimientoDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'cantidad');
      expect(err?.constraints?.min).toBe('La cantidad debe ser como mínimo 1');
    });

    it('debería rechazar si la observación supera los 50 caracteres', async () => {
      // 1. ARRANGE
      const payload = {
        id_inventario: 1,
        tipo: movimientos_stock_tipo.INGRESO,
        cantidad: 2,
        observacion: 'X'.repeat(51),
      };

      // 2. ACT
      const dto = plainToInstance(CreateMovimientoDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'observacion');
      expect(err?.constraints?.maxLength).toBe('La observación no puede tener más de 50 caracteres');
    });
  });

  describe('FilterMovimientosDto', () => {
    it('debería validar fechas con formato ISO correcto', async () => {
      // 1. ARRANGE
      const dtoValido = plainToInstance(FilterMovimientosDto, {
        fechaDesde: '2026-10-01',
        fechaHasta: '2026-10-31',
        tipo: movimientos_stock_tipo.SALIDA,
      });

      // 2. ACT
      const errors = await validate(dtoValido);

      // 3. ASSERT
      expect(errors.length).toBe(0);
    });

    it('debería rechazar fechas con formato inválido', async () => {
      // 1. ARRANGE
      const dtoInvalido = plainToInstance(FilterMovimientosDto, {
        fechaDesde: 'fecha-invalida',
      });

      // 2. ACT
      const errors = await validate(dtoInvalido);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'fechaDesde');
      expect(err?.constraints?.isDateString).toContain('fechaDesde debe ser una fecha en formato ISO');
    });

    it('debería validar filtros relacionales (id_marca, id_categoria, id_modelo, id_inventario) como enteros >= 1', async () => {
      const dtoValido = plainToInstance(FilterMovimientosDto, {
        id_marca: '1',
        id_categoria: '2',
        id_modelo: '3',
        id_inventario: '4',
      });
      expect((await validate(dtoValido)).length).toBe(0);
      expect(dtoValido.id_marca).toBe(1);

      const dtoInvalido = plainToInstance(FilterMovimientosDto, {
        id_marca: '0',
        id_modelo: '1.5',
      });
      const errors = await validate(dtoInvalido);
      expect(errors.find((e) => e.property === 'id_marca')).toBeDefined();
      expect(errors.find((e) => e.property === 'id_modelo')).toBeDefined();
    });
  });
});

