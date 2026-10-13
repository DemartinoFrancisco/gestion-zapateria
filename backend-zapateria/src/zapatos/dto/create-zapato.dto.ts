import { IsString, IsNotEmpty, IsNumber, IsPositive, IsInt, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateZapatoDto {
  @ApiProperty({
    description: 'Nombre del modelo de calzado',
    example: 'Air Max 90',
    maxLength: 100,
  })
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
    description: 'Precio de lista del modelo (mayor a 0)',
    example: 85000,
  })
  @IsNumber({}, { message: 'El precio de lista debe ser un número' })
  @IsPositive({ message: 'El precio de lista debe ser mayor a 0' })
  precio_lista: number;
}