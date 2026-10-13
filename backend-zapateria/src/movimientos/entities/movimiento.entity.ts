import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { movimientos_stock_tipo } from '@prisma/client';

export class Movimiento {
  @ApiProperty({
    description: 'Identificador único del movimiento',
    example: 1,
  })
  id_movimiento: number;

  @ApiProperty({
    description: 'Identificador del registro de inventario (FK)',
    example: 1,
  })
  id_inventario: number;

  @ApiProperty({
    description: 'Tipo de movimiento (INGRESO o SALIDA)',
    enum: movimientos_stock_tipo,
    example: movimientos_stock_tipo.INGRESO,
  })
  tipo: movimientos_stock_tipo;

  @ApiProperty({
    description: 'Cantidad de unidades afectadas',
    example: 5,
  })
  cantidad: number;

  @ApiProperty({
    description: 'Fecha y hora del registro del movimiento',
    example: '2026-10-12T15:00:00.000Z',
  })
  fecha_hora: Date;

  @ApiPropertyOptional({
    description: 'Observación o motivo del movimiento',
    example: 'Reposición de stock por compra mayorista',
  })
  observacion?: string | null;
}
