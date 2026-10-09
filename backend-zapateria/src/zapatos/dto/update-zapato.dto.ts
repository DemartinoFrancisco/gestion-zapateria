import { PartialType, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateZapatoDto } from './create-zapato.dto.js';

export class UpdateZapatoDto extends PartialType(CreateZapatoDto) {
  @ApiPropertyOptional({
    description: 'Estado del zapato (true = activo, false = borrado lógico/inactivo)',
    example: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'El campo activo debe ser un booleano (true o false)' })
  activo?: boolean;
}
