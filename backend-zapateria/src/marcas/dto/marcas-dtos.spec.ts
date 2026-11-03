import { describe, it, expect } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateMarcaDto } from './create-marca.dto.js';
import { UpdateMarcaDto } from './update-marca.dto.js';

describe('Marcas DTOs - Validaciones', () => {
  describe('CreateMarcaDto', () => {
    it('debería aceptar un nombre de marca válido', async () => {
      // 1. ARRANGE
      const payload = { nombre_marca: 'Puma' };

      // 2. ACT
      const dto = plainToInstance(CreateMarcaDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBe(0);
    });

    it('debería rechazar un nombre de marca vacío', async () => {
      // 1. ARRANGE
      const payload = { nombre_marca: '' };

      // 2. ACT
      const dto = plainToInstance(CreateMarcaDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'nombre_marca');
      expect(err?.constraints?.isNotEmpty).toBe('El nombre de la marca no puede estar vacío');
    });

    it('debería rechazar si supera los 50 caracteres', async () => {
      // 1. ARRANGE
      const payload = { nombre_marca: 'M'.repeat(51) };

      // 2. ACT
      const dto = plainToInstance(CreateMarcaDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'nombre_marca');
      expect(err?.constraints?.maxLength).toBe('El nombre de la marca no puede tener más de 50 caracteres');
    });

    it('debería recortar espacios con @Trim() y rechazar solo espacios', async () => {
      const dtoOk = plainToInstance(CreateMarcaDto, { nombre_marca: '  Nike  ' });
      expect(dtoOk.nombre_marca).toBe('Nike');
      expect((await validate(dtoOk)).length).toBe(0);

      const dtoSoloEspacios = plainToInstance(CreateMarcaDto, { nombre_marca: '   ' });
      const errors = await validate(dtoSoloEspacios);
      expect(errors.find((e) => e.property === 'nombre_marca')?.constraints?.isNotEmpty).toBeDefined();
    });
  });

  describe('UpdateMarcaDto', () => {
    it('debería permitir actualización parcial de la marca', async () => {
      // 1. ARRANGE
      const payload = { nombre_marca: 'Puma Sport' };

      // 2. ACT
      const dto = plainToInstance(UpdateMarcaDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBe(0);
    });
  });
});

