import { IsOptional, IsString, IsNumber, IsBoolean, IsInt, Min } from 'class-validator';
import { Transform, Type }                                 from 'class-transformer';
import { ApiPropertyOptional }                             from '@nestjs/swagger';
import { Trim }                                              from '../../common/transformers/trim.transformer.js';
import { PaginacionDto }                                   from '../../common/dto/paginacion.dto.js';

export class FilterZapatosDto extends PaginacionDto {

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: Filtro exacto por ID
  // Ejemplo: GET /zapatos?id_marca=1
  // ──────────────────────────────────────────────────────────────────────────
  @ApiPropertyOptional({ description: 'ID exacto de la marca', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_marca?: number;

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: Filtro exacto por ID
  // Ejemplo: GET /zapatos?id_categoria=2
  // ──────────────────────────────────────────────────────────────────────────
  @ApiPropertyOptional({ description: 'ID exacto de la categoría', example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_categoria?: number;

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: término de búsqueda en nombre del modelo (heredado de PaginacionDto.search)
  // Ejemplo: GET /zapatos?search=air
  // ──────────────────────────────────────────────────────────────────────────

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: nombre de marca
  // Ejemplo: GET /zapatos?marca=nike  → trae todo lo que contenga "nike"
  // ──────────────────────────────────────────────────────────────────────────
  @ApiPropertyOptional({ description: 'Nombre parcial de la marca', example: 'Nike' })
  @IsOptional()
  @Trim()
  @IsString()
  marca?: string;

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: nombre de categoría
  // Ejemplo: GET /zapatos?categoria=running
  // ──────────────────────────────────────────────────────────────────────────
  @ApiPropertyOptional({ description: 'Nombre parcial de la categoría', example: 'Running' })
  @IsOptional()
  @Trim()
  @IsString()
  categoria?: string;

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: estado activo/inactivo/todos
  // Los query params llegan como string ("true" / "false").
  // @Transform los convierte a boolean antes de que @IsBoolean los valide.
  // Si no se envía (undefined), el backend no aplica filtro por estado y devuelve todo el catálogo histórico.
  // Ejemplo: GET /zapatos?activo=true | GET /zapatos?activo=false | GET /zapatos (todos)
  // ──────────────────────────────────────────────────────────────────────────
  @ApiPropertyOptional({ description: 'Estado activo del modelo (true / false)', example: true })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true')  return true;
    if (value === 'false') return false;
    return value; // ← si no es 'true' ni 'false', lo deja pasar y @IsBoolean lo rechaza con un 400
  })
  @IsBoolean()
  activo?: boolean;

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: precio mínimo (precio >= precioMin)
  // @Type convierte el string del query param a number para @IsNumber y @Min.
  // Ejemplo: GET /zapatos?precioMin=50000
  // ──────────────────────────────────────────────────────────────────────────
  @ApiPropertyOptional({ description: 'Precio mínimo inclusive', example: 50000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  precioMin?: number;

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: precio máximo (precio <= precioMax)
  // Ejemplo: GET /zapatos?precioMax=100000
  // Combinado con precioMin: GET /zapatos?precioMin=50000&precioMax=100000
  // ──────────────────────────────────────────────────────────────────────────
  @ApiPropertyOptional({ description: 'Precio máximo inclusive', example: 100000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  precioMax?: number;
}
