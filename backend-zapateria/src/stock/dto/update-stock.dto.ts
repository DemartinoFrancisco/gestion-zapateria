import { IsInt, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateStockDto {
  @ApiProperty({
    description: 'Cantidad de unidades disponibles en stock para este talle',
    example: 20,
    required: false,
    minimum: 0,
  })
  @IsOptional()
  @IsInt({ message: 'El stock_actual debe ser un número entero' })
  @Min(0, { message: 'El stock_actual no puede ser menor a 0' })
  stock_actual?: number;
}
