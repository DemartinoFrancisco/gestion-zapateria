import { IsOptional, IsInt, Min, Max, IsString, MaxLength, IsBoolean } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../transformers/trim.transformer.js';

// DTO de paginación y búsqueda textual reutilizable en cualquier endpoint de listado.
// Uso: GET /zapatos?page=2&limit=20&search=air
export class PaginacionDto {
  @ApiPropertyOptional({
    description: 'Número de página (empieza en 1)',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page debe ser un número entero' })
  @Min(1, { message: 'page debe ser mayor o igual a 1' })
  page?: number = 1;

  @ApiPropertyOptional({
    description:
      'Cantidad de resultados por página (máximo 100). Valores superiores a 100 serán rechazados con 400 Bad Request.',
    example: 20,
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit debe ser un número entero' })
  @Min(1, { message: 'limit debe ser mayor o igual a 1' })
  @Max(100, { message: 'El límite máximo de resultados por página es de 100' })
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Término opcional de búsqueda por nombre o identificador',
    example: 'Nike',
    maxLength: 100,
  })
  @IsOptional()
  @Trim()
  @IsString({ message: 'search debe ser una cadena de texto' })
  @MaxLength(100, { message: 'El término de búsqueda no puede superar los 100 caracteres' })
  search?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por estado activa (true / false) en marcas o categorías',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean({ message: 'activa debe ser un valor booleano (true o false)' })
  activa?: boolean;
}
