import { IsOptional, IsString, IsNumber, IsBoolean, Min } from 'class-validator';
import { Transform, Type }                                 from 'class-transformer';
import { PaginacionDto }                                   from '../../common/dto/paginacion.dto.js';

export class FilterZapatosDto extends PaginacionDto {

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: nombre de marca
  // Ejemplo: GET /zapatos?marca=nike  → trae todo lo que contenga "nike"
  // ──────────────────────────────────────────────────────────────────────────
  @IsOptional()
  @IsString()
  marca?: string;

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: nombre de categoría
  // Ejemplo: GET /zapatos?categoria=running
  // ──────────────────────────────────────────────────────────────────────────
  @IsOptional()
  @IsString()
  categoria?: string;

  // ──────────────────────────────────────────────────────────────────────────
  // FILTRO: estado activo/inactivo
  // Los query params llegan como string ("true" / "false").
  // @Transform los convierte a boolean antes de que @IsBoolean los valide.
  // Por defecto el servicio asume activo: true, pero este filtro permite
  // traer los inactivos pasando activo=false.
  // Ejemplo: GET /zapatos?activo=false
  // ──────────────────────────────────────────────────────────────────────────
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
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  precioMax?: number;
}
