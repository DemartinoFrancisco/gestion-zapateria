import { IsInt, IsNotEmpty, IsNumber, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateStockDto {
  @ApiProperty({
    description: 'ID del modelo de zapato asociado (FK hacia modelos_zapatos)',
    example: 1,
  })
  @IsInt({ message: 'El id_modelo debe ser un número entero' })
  @IsNotEmpty({ message: 'El id_modelo es obligatorio' })
  id_modelo: number;

  @ApiProperty({
    description: 'Talle del calzado (admite decimales, ej. 40.5)',
    example: 41.5,
  })
  @IsNumber({}, { message: 'El talle debe ser un valor numérico' })
  @Min(0, { message: 'El talle debe ser mayor o igual a 0' })
  @IsNotEmpty({ message: 'El talle es obligatorio' })
  talle: number;

  @ApiProperty({
    description: 'Cantidad de unidades disponibles en stock para este talle',
    example: 10,
    required: false,
    default: 0,
  })
  @IsOptional()
  @IsInt({ message: 'El stock_actual debe ser un número entero' })
  @Min(0, { message: 'El stock_actual no puede ser menor a 0' })
  stock_actual?: number;
}

