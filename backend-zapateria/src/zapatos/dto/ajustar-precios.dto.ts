import { IsNotEmpty, IsNumber, IsOptional, IsString, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class AjustarPreciosDto {
  // ──────────────────────────────────────────────────────────────────────────
  // Porcentaje de ajuste:
  // Positivo para aumentos (ej: 10 representa +10%)
  // Negativo para descuentos/ofertas (ej: -15 representa -15%)
  // Límite: entre -99% (no se puede reducir a cero) y +1000%
  // ──────────────────────────────────────────────────────────────────────────
  @ApiProperty({
    description: 'Porcentaje de ajuste. Positivo para aumento (ej: 10 = +10%), negativo para descuento (ej: -15 = -15%). Rango permitido: -99 a 1000.',
    example: 10,
    minimum: -99,
    maximum: 1000,
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'El porcentaje debe ser un valor numérico' })
  @IsNotEmpty({ message: 'El porcentaje no puede estar vacío' })
  @Min(-99, { message: 'El porcentaje no puede ser menor a -99% (no se puede reducir el precio a cero o menos)' })
  @Max(1000, { message: 'El porcentaje no puede ser mayor a 1000%' })
  porcentaje: number;

  // ──────────────────────────────────────────────────────────────────────────
  // Filtros opcionales para aplicar el ajuste solo a ciertos zapatos
  // ──────────────────────────────────────────────────────────────────────────
  @ApiPropertyOptional({
    description: 'Nombre de la marca (texto parcial o exacto)',
    example: 'Nike',
  })
  @IsOptional()
  @IsString({ message: 'El nombre de la marca debe ser un texto' })
  marca?: string;

  @ApiPropertyOptional({
    description: 'Nombre de la categoría (texto parcial o exacto)',
    example: 'Running',
  })
  @IsOptional()
  @IsString({ message: 'El nombre de la categoría debe ser un texto' })
  categoria?: string;

  @ApiPropertyOptional({
    description: 'Precio mínimo de los zapatos a ajustar',
    example: 50000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'El precio mínimo debe ser un número' })
  @Min(0, { message: 'El precio mínimo no puede ser negativo' })
  precioMin?: number;

  @ApiPropertyOptional({
    description: 'Precio máximo de los zapatos a ajustar',
    example: 100000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'El precio máximo debe ser un número' })
  @Min(0, { message: 'El precio máximo no puede ser negativo' })
  precioMax?: number;
}

