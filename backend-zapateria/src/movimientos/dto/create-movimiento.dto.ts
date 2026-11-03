import { IsInt, Min, IsEnum, IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { movimientos_stock_tipo } from '@prisma/client';
import { Trim } from '../../common/transformers/trim.transformer.js';

export class CreateMovimientoDto {
  @ApiProperty({
    description: 'ID del registro de inventario (FK hacia inventario_talles)',
    example: 1,
  })
  @IsInt({ message: 'El id_inventario debe ser un número entero' })
  @Min(1, { message: 'El id_inventario debe ser mayor o igual a 1' })
  @IsNotEmpty({ message: 'El id_inventario es obligatorio' })
  id_inventario: number;

  @ApiProperty({
    description: 'Tipo de movimiento de inventario (INGRESO o SALIDA)',
    enum: movimientos_stock_tipo,
    example: movimientos_stock_tipo.INGRESO,
  })
  @IsEnum(movimientos_stock_tipo, {
    message: 'El tipo de movimiento debe ser INGRESO o SALIDA',
  })
  @IsNotEmpty({ message: 'El tipo es obligatorio' })
  tipo: movimientos_stock_tipo;

  @ApiProperty({
    description: 'Cantidad de unidades afectadas en el movimiento (mínimo 1)',
    example: 5,
    minimum: 1,
  })
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad debe ser como mínimo 1' })
  @IsNotEmpty({ message: 'La cantidad es obligatoria' })
  cantidad: number;

  @ApiPropertyOptional({
    description: 'Observación o motivo del movimiento de stock',
    example: 'Ingreso por reposición de stock del proveedor',
    maxLength: 50,
  })
  @IsOptional()
  @Trim()
  @IsString({ message: 'La observación debe ser una cadena de texto' })
  @MaxLength(50, { message: 'La observación no puede tener más de 50 caracteres' })
  observacion?: string;
}
