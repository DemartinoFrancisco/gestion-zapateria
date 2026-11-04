import { IsInt, IsNotEmpty, IsNumber, IsPositive, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateStockDto {
  @ApiProperty({
    description: 'ID del modelo de zapato asociado (FK hacia modelos_zapatos)',
    example: 1,
  })
  @IsInt({ message: 'El id_modelo debe ser un número entero' })
  @IsPositive({ message: 'El id_modelo debe ser un número positivo' })
  @IsNotEmpty({ message: 'El id_modelo es obligatorio' })
  id_modelo: number;

  @ApiProperty({
    description: 'Talle del calzado (DECIMAL(4,1): positivo, hasta 1 decimal, máximo 999.9)',
    example: 41.5,
  })
  @IsNumber({ maxDecimalPlaces: 1 }, { message: 'El talle debe ser un valor numérico con hasta 1 decimal' })
  @Min(1, { message: 'El talle debe ser mayor o igual a 1' })
  @Max(999.9, { message: 'El talle no puede superar 999.9' })
  @IsNotEmpty({ message: 'El talle es obligatorio' })
  talle: number;
}
