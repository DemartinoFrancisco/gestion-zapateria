import { IsString, IsNotEmpty, IsNumber, IsPositive } from 'class-validator';

export class CreateZapatoDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre del modelo no puede estar vacío' })
  nombre_modelo: string;

  @IsNumber()
  @IsPositive({ message: 'El ID de la marca debe ser un número positivo' })
  id_marca: number;

  @IsNumber()
  @IsPositive({ message: 'El ID de la categoría debe ser un número positivo' })
  id_categoria: number;

  @IsNumber()
  @IsPositive({ message: 'El precio de lista debe ser mayor a 0' })
  precio_lista: number;
}