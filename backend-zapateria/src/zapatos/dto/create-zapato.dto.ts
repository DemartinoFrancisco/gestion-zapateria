import { IsString, IsNotEmpty, IsNumber, IsPositive, IsInt, MaxLength, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../../common/transformers/trim.transformer.js';

export class CreateZapatoDto {
  @ApiProperty({
    description: 'Nombre del modelo de calzado',
    example: 'Air Max 90',
    maxLength: 100,
  })
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'El nombre del modelo no puede estar vacío' })
  @MaxLength(100, { message: 'El nombre del modelo no puede tener más de 100 caracteres' })
  nombre_modelo: string;

  @ApiProperty({
    description: 'ID de la marca a la que pertenece el modelo',
    example: 1,
  })
  @IsInt({ message: 'El ID de la marca debe ser un número entero' })
  @IsPositive({ message: 'El ID de la marca debe ser un número positivo' })
  id_marca: number;

  @ApiProperty({
    description: 'ID de la categoría a la que pertenece el modelo',
    example: 2,
  })
  @IsInt({ message: 'El ID de la categoría debe ser un número entero' })
  @IsPositive({ message: 'El ID de la categoría debe ser un número positivo' })
  id_categoria: number;

  @ApiProperty({
    description: 'Precio de lista del modelo (mayor a 0, hasta 2 decimales, máximo 99999999.99)',
    example: 85000,
  })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de lista debe ser un número con hasta 2 decimales' })
  @IsPositive({ message: 'El precio de lista debe ser mayor a 0' })
  @Max(99999999.99, { message: 'El precio de lista no puede superar 99999999.99' })
  precio_lista: number;
}
