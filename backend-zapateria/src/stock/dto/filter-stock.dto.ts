import { IsOptional, IsInt, IsNumber, IsString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginacionDto } from '../../common/dto/paginacion.dto.js';
import { Trim } from '../../common/transformers/trim.transformer.js';

export class FilterStockDto extends PaginacionDto {
  @ApiPropertyOptional({ description: 'Filtrar por ID exacto de marca', example: 1 })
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

  @ApiPropertyOptional({ description: 'Filtrar por ID exacto de categoría', example: 2 })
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

  @ApiPropertyOptional({ description: 'Filtrar por ID exacto de modelo de zapato', example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'id_modelo debe ser un número entero' })
  @Min(1, { message: 'id_modelo debe ser mayor o igual a 1' })
  id_modelo?: number;

  @ApiPropertyOptional({ description: 'Filtrar por número exacto de talle (ej. 41.5)', example: 41.5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 }, { message: 'talle debe ser un número con hasta 1 decimal' })
  @Min(0, { message: 'talle debe ser mayor o igual a 0' })
  @Max(999.9, { message: 'talle no puede superar 999.9' })
  talle?: number;

  @ApiPropertyOptional({ description: 'Filtrar por cantidad exacta de stock disponible (ej. 0 para sin stock)', example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'stock_actual debe ser un número entero' })
  @Min(0, { message: 'stock_actual debe ser mayor o igual a 0' })
  stock_actual?: number;

  @ApiPropertyOptional({ description: 'Filtrar por cantidad mínima de stock disponible (ej. 1)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'stockMin debe ser un número entero' })
  @Min(0, { message: 'stockMin debe ser mayor o igual a 0' })
  stockMin?: number;

  @ApiPropertyOptional({ description: 'Filtrar por cantidad máxima de stock disponible (ej. 6, o 0 para sin stock)', example: 6 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'stockMax debe ser un número entero' })
  @Min(0, { message: 'stockMax debe ser mayor o igual a 0' })
  stockMax?: number;
}

