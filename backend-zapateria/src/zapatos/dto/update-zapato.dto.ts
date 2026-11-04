import { PartialType } from '@nestjs/swagger';
import { CreateZapatoDto } from './create-zapato.dto.js';

// DTO para la actualización parcial de un zapato (PATCH /zapatos/:id).
// Hereda los campos de CreateZapatoDto haciéndolos todos opcionales.
// Excluye intencionalmente el campo 'activo', cuya modificación de estado
// se delega exclusivamente a los endpoints especializados PATCH /zapatos/:id/inactivar (inactivar)
// y PATCH /zapatos/:id/activar (reactivar).
export class UpdateZapatoDto extends PartialType(CreateZapatoDto) {}
