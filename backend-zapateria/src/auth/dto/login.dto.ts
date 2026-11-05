import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../../common/transformers/trim.transformer.js';

export class LoginDto {
  @ApiProperty({
    description: 'Nombre de usuario',
    example: 'admin',
    maxLength: 50,
  })
  @Trim()
  @IsString({ message: 'El nombre de usuario debe ser un texto' })
  @IsNotEmpty({ message: 'El nombre de usuario no puede estar vacío' })
  @MaxLength(50, { message: 'El nombre de usuario no puede superar los 50 caracteres' })
  username: string;

  @ApiProperty({
    description: 'Contraseña del usuario',
    example: '********',
    maxLength: 100,
  })
  @IsString({ message: 'La contraseña debe ser un texto' })
  @IsNotEmpty({ message: 'La contraseña no puede estar vacía' })
  @MaxLength(100, { message: 'La contraseña no puede superar los 100 caracteres' })
  password: string;
}

