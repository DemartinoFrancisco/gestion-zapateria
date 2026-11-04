import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../../common/transformers/trim.transformer.js';

export class CreateCategoriaDto {
  @ApiProperty({
    description: 'Nombre único de la categoría de calzado',
    example: 'Deportivo',
    maxLength: 50,
  })
  @Trim()
  @IsString({ message: 'El nombre de la categoría debe ser un texto' })
  @IsNotEmpty({ message: 'El nombre de la categoría no puede estar vacío' })
  @MaxLength(50, {
    message: 'El nombre de la categoría no puede tener más de 50 caracteres',
  })
  nombre_categoria: string;
}
