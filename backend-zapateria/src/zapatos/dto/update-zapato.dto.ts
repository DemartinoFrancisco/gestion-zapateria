import { PartialType } from '@nestjs/mapped-types';
import { CreateZapatoDto } from './create-zapato.dto.js';

export class UpdateZapatoDto extends PartialType(CreateZapatoDto) {}
