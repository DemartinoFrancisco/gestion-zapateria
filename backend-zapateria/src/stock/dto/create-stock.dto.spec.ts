import { describe, it, expect } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateStockDto } from './create-stock.dto.js';
import { FilterStockDto } from './filter-stock.dto.js';

describe('CreateStockDto y FilterStockDto - Validaciones y Reglas de Negocio', () => {
  describe('CreateStockDto', () => {
    it('debería aceptar un DTO válido con id_modelo entero positivo y talle dentro de DECIMAL(4,1)', async () => {
      const dto = plainToInstance(CreateStockDto, { id_modelo: 1, talle: 42.5 });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('debería rechazar si falta el id_modelo, no es entero o no es positivo', async () => {
      const dtoTexto = plainToInstance(CreateStockDto, { id_modelo: 'abc', talle: 42 } as any);
      const errorsTexto = await validate(dtoTexto);
      expect(errorsTexto.find((e) => e.property === 'id_modelo')?.constraints?.isInt).toBe(
        'El id_modelo debe ser un número entero',
      );

      const dtoCero = plainToInstance(CreateStockDto, { id_modelo: 0, talle: 42 });
      const errorsCero = await validate(dtoCero);
      expect(errorsCero.find((e) => e.property === 'id_modelo')?.constraints?.isPositive).toBe(
        'El id_modelo debe ser un número positivo',
      );
    });

    it('debería rechazar talles menores a 1, mayores a 999.9 o con más de 1 decimal', async () => {
      const dtoNeg = plainToInstance(CreateStockDto, { id_modelo: 1, talle: 0 });
      expect((await validate(dtoNeg)).find((e) => e.property === 'talle')?.constraints?.min).toBe(
        'El talle debe ser mayor o igual a 1',
      );

      const dtoOverflow = plainToInstance(CreateStockDto, { id_modelo: 1, talle: 1000 });
      expect((await validate(dtoOverflow)).find((e) => e.property === 'talle')?.constraints?.max).toBe(
        'El talle no puede superar 999.9',
      );

      const dtoDecimales = plainToInstance(CreateStockDto, { id_modelo: 1, talle: 41.55 });
      expect((await validate(dtoDecimales)).find((e) => e.property === 'talle')?.constraints?.isNumber).toBe(
        'El talle debe ser un valor numérico con hasta 1 decimal',
      );
    });
  });

  describe('FilterStockDto', () => {
    it('debería transformar y validar filtros relacionales, talle y rango de stock (stockMin, stockMax)', async () => {
      const dto = plainToInstance(FilterStockDto, {
        id_marca: '1',
        id_categoria: '2',
        id_modelo: '3',
        talle: '41.5',
        stock_actual: '0',
        stockMin: '1',
        stockMax: '6',
        marca: '  Nike  ',
      });
      expect((await validate(dto)).length).toBe(0);
      expect(dto.stock_actual).toBe(0);
      expect(dto.stockMin).toBe(1);
      expect(dto.stockMax).toBe(6);
      expect(dto.talle).toBe(41.5);
      expect(dto.marca).toBe('Nike');
    });

    it('debería rechazar stock_actual, stockMin o stockMax negativos o decimales', async () => {
      const dto = plainToInstance(FilterStockDto, {
        stock_actual: '-1',
        stockMin: '-2',
        stockMax: '3.5',
        talle: '41.55',
      });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'stock_actual')).toBeDefined();
      expect(errors.find((e) => e.property === 'stockMin')).toBeDefined();
      expect(errors.find((e) => e.property === 'stockMax')).toBeDefined();
      expect(errors.find((e) => e.property === 'talle')).toBeDefined();
    });
  });
});
