import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../../common/transformers/trim.transformer.js';

export class LoginDto {
  @ApiProperty({
    description: 'Nombre de usuario (máximo 10 caracteres, sensible a mayúsculas y minúsculas)',
    example: 'AdminUser',
    maxLength: 10,
  })
  @Trim()
  @IsString({ message: 'El nombre de usuario debe ser un texto' })
  @IsNotEmpty({ message: 'El nombre de usuario no puede estar vacío' })
  @MaxLength(10, { message: 'El nombre de usuario no puede superar los 10 caracteres' })
  username: string;

  @ApiProperty({
    description:
      'Contraseña del usuario (máximo 10 caracteres, sensible a mayúsculas/minúsculas, mínimo 1 mayúscula, 1 minúscula y 1 número)',
    example: 'Clave123',
    maxLength: 10,
  })
  @IsString({ message: 'La contraseña debe ser un texto' })
  @IsNotEmpty({ message: 'La contraseña no puede estar vacía' })
  @MaxLength(10, { message: 'La contraseña no puede superar los 10 caracteres' })
  password: string;
}
