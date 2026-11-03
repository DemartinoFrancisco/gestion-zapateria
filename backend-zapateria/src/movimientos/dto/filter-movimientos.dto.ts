import { IsOptional, IsDateString, IsEnum, IsInt, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { movimientos_stock_tipo } from '@prisma/client';
import { PaginacionDto } from '../../common/dto/paginacion.dto.js';
import { Trim } from '../../common/transformers/trim.transformer.js';

export class FilterMovimientosDto extends PaginacionDto {
  @ApiPropertyOptional({
    description: 'Fecha inicial para filtrar movimientos (formato ISO: YYYY-MM-DD o YYYY-MM-DDTHH:mm:ssZ)',
    example: '2026-10-01',
  })
  @IsOptional()
  @IsDateString({}, { message: 'fechaDesde debe ser una fecha en formato ISO válido (ej: 2026-10-01)' })
  fechaDesde?: string;

  @ApiPropertyOptional({
    description: 'Fecha final para filtrar movimientos (formato ISO: YYYY-MM-DD o YYYY-MM-DDTHH:mm:ssZ)',
    example: '2026-10-31',
  })
  @IsOptional()
  @IsDateString({}, { message: 'fechaHasta debe ser una fecha en formato ISO válido (ej: 2026-10-31)' })
  fechaHasta?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por tipo de movimiento (INGRESO o SALIDA)',
    enum: movimientos_stock_tipo,
    example: movimientos_stock_tipo.INGRESO,
  })
  @IsOptional()
  @IsEnum(movimientos_stock_tipo, { message: 'El tipo debe ser INGRESO o SALIDA' })
  tipo?: movimientos_stock_tipo;

  @ApiPropertyOptional({ description: 'Filtrar por ID de marca (exacto)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'id_marca debe ser un número entero' })
  @Min(1, { message: 'id_marca debe ser mayor o igual a 1' })
  id_marca?: number;

  @ApiPropertyOptional({ description: 'Filtrar por nombre parcial de marca', example: 'Nike' })
  @IsOptional()
  @Trim()
  @IsString({ message: 'marca debe ser una cadena de texto' })
  marca?: string;

  @ApiPropertyOptional({ description: 'Filtrar por ID de categoría (exacto)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'id_categoria debe ser un número entero' })
  @Min(1, { message: 'id_categoria debe ser mayor o igual a 1' })
  id_categoria?: number;

  @ApiPropertyOptional({ description: 'Filtrar por nombre parcial de categoría', example: 'Running' })
  @IsOptional()
  @Trim()
  @IsString({ message: 'categoria debe ser una cadena de texto' })
  categoria?: string;

  @ApiPropertyOptional({ description: 'Filtrar por ID de modelo de zapato (exacto)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'id_modelo debe ser un número entero' })
  @Min(1, { message: 'id_modelo debe ser mayor o igual a 1' })
  id_modelo?: number;

  @ApiPropertyOptional({ description: 'Filtrar por ID de inventario (talle puntual de un modelo)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'id_inventario debe ser un número entero' })
  @Min(1, { message: 'id_inventario debe ser mayor o igual a 1' })
  id_inventario?: number;
}
