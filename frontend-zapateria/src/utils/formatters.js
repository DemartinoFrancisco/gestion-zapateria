// Formateador visual para números de talle (ej. 42 o 41.5)
export function formatTalle(valor) {
  if (valor === null || valor === undefined || valor === '') return '—';
  const num = Number(valor);
  if (isNaN(num)) return String(valor);
  return num % 1 === 0 ? num.toString() : num.toFixed(1);
}

