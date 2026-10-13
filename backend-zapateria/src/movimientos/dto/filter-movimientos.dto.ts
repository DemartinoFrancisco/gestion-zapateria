import { IsOptional, IsDateString, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { movimientos_stock_tipo } from '@prisma/client';
import { PaginacionDto } from '../../common/dto/paginacion.dto.js';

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
}

