import { Transform } from 'class-transformer';

// Decorador reutilizable: recorta espacios al inicio y al final de los strings recibidos
// (evita datos sucios como " Max 90" y strings de solo espacios que pasaban @IsNotEmpty).
export const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

