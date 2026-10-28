import { IsInt, IsNotEmpty, IsNumber, Min } from 'class-validator';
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
}
