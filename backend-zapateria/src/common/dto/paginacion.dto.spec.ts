import { describe, it, expect } from 'vitest';
import { ValidationPipe, BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PaginacionDto } from './paginacion.dto.js';
import { FilterZapatosDto } from '../../zapatos/dto/filter-zapatos.dto.js';
import { FilterMovimientosDto } from '../../movimientos/dto/filter-movimientos.dto.js';

describe('PaginacionDto y DTOs derivados - Regla de seguridad de límite máximo', () => {
  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  describe('Validación directa con class-validator en PaginacionDto', () => {
    it('debe aceptar valores válidos (limit = 100, límite máximo permitido)', async () => {
      const dto = plainToInstance(PaginacionDto, { page: 1, limit: 100 });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('debe aceptar valores por defecto o menores a 100', async () => {
      const dto = plainToInstance(PaginacionDto, { page: 1, limit: 20 });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('debe rechazar limit superior a 100 con el mensaje semántico configurado', async () => {
      const dto = plainToInstance(PaginacionDto, { page: 1, limit: 101 });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);

      const limitError = errors.find((err) => err.property === 'limit');
      expect(limitError).toBeDefined();
      expect(limitError?.constraints?.max).toBe(
        'El límite máximo de resultados por página es de 100',
      );
    });

    it('debe rechazar limit menor a 1', async () => {
      const dto = plainToInstance(PaginacionDto, { page: 1, limit: 0 });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);

      const limitError = errors.find((err) => err.property === 'limit');
      expect(limitError).toBeDefined();
      expect(limitError?.constraints?.min).toBe(
        'limit debe ser mayor o igual a 1',
      );
    });
  });

  describe('Integración con ValidationPipe global (@Type y @Max)', () => {
    it('ValidationPipe rechaza query param { limit: "150" } arrojando BadRequestException 400', async () => {
      const queryParams = { page: '1', limit: '150' };

      await expect(
        pipe.transform(queryParams, {
          type: 'query',
          metatype: PaginacionDto,
        }),
      ).rejects.toThrow(BadRequestException);

      try {
        await pipe.transform(queryParams, {
          type: 'query',
          metatype: PaginacionDto,
        });
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        const response = (error as BadRequestException).getResponse() as any;
        expect(response.message).toContain(
          'El límite máximo de resultados por página es de 100',
        );
      }
    });

    it('ValidationPipe rechaza FilterZapatosDto cuando limit supera 100', async () => {
      const queryParams = { limit: '200', marca: 'Nike' };

      try {
        await pipe.transform(queryParams, {
          type: 'query',
          metatype: FilterZapatosDto,
        });
        expect.unreachable('Debería haber lanzado BadRequestException');
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        const response = (error as BadRequestException).getResponse() as any;
        expect(response.message).toContain(
          'El límite máximo de resultados por página es de 100',
        );
      }
    });

    it('ValidationPipe rechaza FilterMovimientosDto cuando limit supera 100', async () => {
      const queryParams = { limit: '101' };

      try {
        await pipe.transform(queryParams, {
          type: 'query',
          metatype: FilterMovimientosDto,
        });
        expect.unreachable('Debería haber lanzado BadRequestException');
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        const response = (error as BadRequestException).getResponse() as any;
        expect(response.message).toContain(
          'El límite máximo de resultados por página es de 100',
        );
      }
    });
  });
});

