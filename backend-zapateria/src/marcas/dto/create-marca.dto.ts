import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../../common/transformers/trim.transformer.js';

export class CreateMarcaDto {
  @ApiProperty({
    description: 'Nombre de la marca comercial',
    example: 'Nike',
    maxLength: 50,
  })
  @Trim()
  @IsString({ message: 'El nombre de la marca debe ser un texto' })
  @IsNotEmpty({ message: 'El nombre de la marca no puede estar vacío' })
  @MaxLength(50, { message: 'El nombre de la marca no puede tener más de 50 caracteres' })
  nombre_marca: string;
}
