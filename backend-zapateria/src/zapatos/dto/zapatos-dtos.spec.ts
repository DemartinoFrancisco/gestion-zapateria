import { describe, it, expect } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateZapatoDto } from './create-zapato.dto.js';
import { AjustarPreciosDto } from './ajustar-precios.dto.js';
import { FilterZapatosDto } from './filter-zapatos.dto.js';

describe('Zapatos DTOs - Validaciones y Reglas de Negocio', () => {
  // ───────────────────────────────────────────────────────────────────────────
  // CreateZapatoDto
  // ───────────────────────────────────────────────────────────────────────────
  describe('CreateZapatoDto', () => {
    it('debería aceptar un DTO con datos válidos', async () => {
      // 1. ARRANGE
      const payload = {
        nombre_modelo: 'Air Max 90',
        id_marca: 1,
        id_categoria: 2,
        precio_lista: 89999.5,
      };

      // 2. ACT
      const dto = plainToInstance(CreateZapatoDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBe(0);
    });

    it('debería rechazar si falta el nombre del modelo o está vacío', async () => {
      // 1. ARRANGE
      const payload = {
        nombre_modelo: '',
        id_marca: 1,
        id_categoria: 2,
        precio_lista: 50000,
      };

      // 2. ACT
      const dto = plainToInstance(CreateZapatoDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'nombre_modelo');
      expect(err).toBeDefined();
      expect(err?.constraints?.isNotEmpty).toBe('El nombre del modelo no puede estar vacío');
    });

    it('debería rechazar si el nombre del modelo supera los 100 caracteres', async () => {
      // 1. ARRANGE
      const payload = {
        nombre_modelo: 'A'.repeat(101),
        id_marca: 1,
        id_categoria: 2,
        precio_lista: 50000,
      };

      // 2. ACT
      const dto = plainToInstance(CreateZapatoDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'nombre_modelo');
      expect(err?.constraints?.maxLength).toBe('El nombre del modelo no puede tener más de 100 caracteres');
    });

    it('debería rechazar si el precio de lista es menor o igual a cero', async () => {
      // 1. ARRANGE
      const payload = {
        nombre_modelo: 'Air Max',
        id_marca: 1,
        id_categoria: 2,
        precio_lista: 0,
      };

      // 2. ACT
      const dto = plainToInstance(CreateZapatoDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const err = errors.find((e) => e.property === 'precio_lista');
      expect(err?.constraints?.isPositive).toBe('El precio de lista debe ser mayor a 0');
    });

    it('debería rechazar si los IDs de marca o categoría son negativos o no enteros', async () => {
      // 1. ARRANGE
      const payload = {
        nombre_modelo: 'Air Max',
        id_marca: -1,
        id_categoria: 2.5,
        precio_lista: 1000,
      };

      // 2. ACT
      const dto = plainToInstance(CreateZapatoDto, payload);
      const errors = await validate(dto);

      // 3. ASSERT
      expect(errors.length).toBeGreaterThan(0);
      const errMarca = errors.find((e) => e.property === 'id_marca');
      expect(errMarca?.constraints?.isPositive).toBe('El ID de la marca debe ser un número positivo');
      const errCat = errors.find((e) => e.property === 'id_categoria');
      expect(errCat?.constraints?.isInt).toBe('El ID de la categoría debe ser un número entero');
    });

    it('debería recortar espacios con @Trim() y rechazar nombres compuestos solo por espacios', async () => {
      const dtoConEspacios = plainToInstance(CreateZapatoDto, {
        nombre_modelo: '   Air Max 90   ',
        id_marca: 1,
        id_categoria: 2,
        precio_lista: 50000,
      });
      expect(dtoConEspacios.nombre_modelo).toBe('Air Max 90');
      expect((await validate(dtoConEspacios)).length).toBe(0);

      const dtoSoloEspacios = plainToInstance(CreateZapatoDto, {
        nombre_modelo: '     ',
        id_marca: 1,
        id_categoria: 2,
        precio_lista: 50000,
      });
      const errors = await validate(dtoSoloEspacios);
      expect(errors.find((e) => e.property === 'nombre_modelo')?.constraints?.isNotEmpty).toBeDefined();
    });

    it('debería rechazar precios con más de 2 decimales o que superen DECIMAL(10,2)', async () => {
      const dtoDecimales = plainToInstance(CreateZapatoDto, {
        nombre_modelo: 'Air Max',
        id_marca: 1,
        id_categoria: 2,
        precio_lista: 100.555,
      });
      const dtoOverflow = plainToInstance(CreateZapatoDto, {
        nombre_modelo: 'Air Max',
        id_marca: 1,
        id_categoria: 2,
        precio_lista: 100000000,
      });

      expect((await validate(dtoDecimales)).find((e) => e.property === 'precio_lista')).toBeDefined();
      expect((await validate(dtoOverflow)).find((e) => e.property === 'precio_lista')?.constraints?.max).toBe(
        'El precio de lista no puede superar 99999999.99',
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // AjustarPreciosDto
  // ───────────────────────────────────────────────────────────────────────────
  describe('AjustarPreciosDto', () => {
    it('debería aceptar porcentajes válidos (aumento positivo y descuento negativo)', async () => {
      // 1. ARRANGE & 2. ACT
      const dtoAumento = plainToInstance(AjustarPreciosDto, { porcentaje: 15 });
      const dtoDescuento = plainToInstance(AjustarPreciosDto, { porcentaje: -20 });

      // 3. ASSERT
      expect((await validate(dtoAumento)).length).toBe(0);
      expect((await validate(dtoDescuento)).length).toBe(0);
    });

    it('debería rechazar porcentaje 0% porque no generaría cambios', async () => {
      // 1. ARRANGE
      const dto = plainToInstance(AjustarPreciosDto, { porcentaje: 0 });

      // 2. ACT
      const errors = await validate(dto);

      // 3. ASSERT
      const err = errors.find((e) => e.property === 'porcentaje');
      expect(err?.constraints?.notEquals).toBe('El porcentaje no puede ser 0% (no generaría ningún cambio).');
    });

    it('debería rechazar porcentajes menores a -99% o mayores a 1000%', async () => {
      // 1. ARRANGE & 2. ACT
      const dtoBajo = plainToInstance(AjustarPreciosDto, { porcentaje: -100 });
      const dtoAlto = plainToInstance(AjustarPreciosDto, { porcentaje: 1001 });

      const errorsBajo = await validate(dtoBajo);
      const errorsAlto = await validate(dtoAlto);

      // 3. ASSERT
      expect(errorsBajo.find((e) => e.property === 'porcentaje')?.constraints?.min).toBe(
        'El porcentaje no puede ser menor a -99% (no se puede reducir el precio a cero o menos)',
      );
      expect(errorsAlto.find((e) => e.property === 'porcentaje')?.constraints?.max).toBe(
        'El porcentaje no puede ser mayor a 1000%',
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // FilterZapatosDto
  // ───────────────────────────────────────────────────────────────────────────
  describe('FilterZapatosDto', () => {
    it('debería transformar strings booleanos "true" y "false" a tipos boolean nativos', () => {
      // 1. ARRANGE & 2. ACT
      const dtoActivo = plainToInstance(FilterZapatosDto, { activo: 'true' });
      const dtoInactivo = plainToInstance(FilterZapatosDto, { activo: 'false' });

      // 3. ASSERT
      expect(dtoActivo.activo).toBe(true);
      expect(dtoInactivo.activo).toBe(false);
    });

    it('debería rechazar id_marca o id_categoria decimales en filtros', async () => {
      const dto = plainToInstance(FilterZapatosDto, { id_marca: '1.5', id_categoria: '0' });
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'id_marca')).toBeDefined();
      expect(errors.find((e) => e.property === 'id_categoria')).toBeDefined();
    });
  });
});

