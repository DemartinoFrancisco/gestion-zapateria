import { describe, it, expect } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateCategoriaDto } from './create-categoria.dto.js';
import { UpdateCategoriaDto } from './update-categoria.dto.js';

describe('Categorias DTOs - Validaciones', () => {
  describe('CreateCategoriaDto', () => {
    it('debería aceptar un nombre de categoría válido', async () => {
      // 1. ARRANGE
      const payload = { nombre_categoria: 'Botas' };

      // 2. ACT
      const dto = plainToInstance(CreateCategoriaDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBe(0);
    });

    it('debería rechazar un nombre de categoría vacío', async () => {
      // 1. ARRANGE
      const payload = { nombre_categoria: '' };

      // 2. ACT
      const dto = plainToInstance(CreateCategoriaDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'nombre_categoria');
      expect(err?.constraints?.isNotEmpty).toBe('El nombre de la categoría no puede estar vacío');
    });

    it('debería rechazar si supera los 50 caracteres', async () => {
      // 1. ARRANGE
      const payload = { nombre_categoria: 'C'.repeat(51) };

      // 2. ACT
      const dto = plainToInstance(CreateCategoriaDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'nombre_categoria');
      expect(err?.constraints?.maxLength).toBe('El nombre de la categoría no puede tener más de 50 caracteres');
    });

    it('debería recortar espacios con @Trim() y rechazar solo espacios', async () => {
      const dtoOk = plainToInstance(CreateCategoriaDto, { nombre_categoria: '  Botas  ' });
      expect(dtoOk.nombre_categoria).toBe('Botas');
      expect((await validate(dtoOk)).length).toBe(0);

      const dtoSoloEspacios = plainToInstance(CreateCategoriaDto, { nombre_categoria: '   ' });
      const errors = await validate(dtoSoloEspacios);
      expect(errors.find((e) => e.property === 'nombre_categoria')?.constraints?.isNotEmpty).toBeDefined();
    });
  });

  describe('UpdateCategoriaDto', () => {
    it('debería permitir actualización parcial de la categoría', async () => {
      // 1. ARRANGE
      const payload = { nombre_categoria: 'Botas de Nieve' };

      // 2. ACT
      const dto = plainToInstance(UpdateCategoriaDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBe(0);
    });
  });
});

