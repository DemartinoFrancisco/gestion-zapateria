import { describe, it, expect } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateStockDto } from './create-stock.dto.js';

describe('CreateStockDto - Validaciones y Reglas de Negocio', () => {
  it('debería aceptar un DTO válido con id_modelo entero y talle positivo', async () => {
    // 1. ARRANGE
    const payload = { id_modelo: 1, talle: 42.5 };

    // 2. ACT
    const dto = plainToInstance(CreateStockDto, payload);
    const errors = await validate(dto);

    // 3. ASSERT
    expect(errors.length).toBe(0);
  });

  it('debería rechazar si falta el id_modelo o no es un entero', async () => {
    // 1. ARRANGE
    const payload = { id_modelo: 'abc', talle: 42 };

    // 2. ACT
    const dto = plainToInstance(CreateStockDto, payload as any);
    const errors = await validate(dto);

    // 3. ASSERT
    expect(errors.length).toBeGreaterThan(0);
    const err = errors.find((e) => e.property === 'id_modelo');
    expect(err?.constraints?.isInt).toBe('El id_modelo debe ser un número entero');
  });

  it('debería rechazar si el talle es negativo o no numérico', async () => {
    // 1. ARRANGE
    const payload = { id_modelo: 1, talle: -5 };

    // 2. ACT
    const dto = plainToInstance(CreateStockDto, payload);
    const errors = await validate(dto);

    // 3. ASSERT
    expect(errors.length).toBeGreaterThan(0);
    const err = errors.find((e) => e.property === 'talle');
    expect(err?.constraints?.min).toBe('El talle debe ser mayor o igual a 0');
  });
});

