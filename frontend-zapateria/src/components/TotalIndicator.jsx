/**
 * Componente Reutilizable: TotalIndicator
 * Muestra el total de registros encontrados:
 * - Sin filtros: "Total: 2 categorías" / "Total: 9 modelos"
 * - Con filtros: "Total: 1 categoría (filtradas de 2)" / "Total: 3 modelos (filtrados de 9)"
 */
export default function TotalIndicator({
  total = 0,
  totalGlobal,
  hasFilters = false,
  singular = 'registro',
  plural = 'registros',
  gender = 'm', // 'm' (masculino) | 'f' (femenino)
  className = '',
}) {
  const isSingular = total === 1;
  const noun = isSingular ? singular : plural;
  const hasGlobalCount = totalGlobal !== undefined && totalGlobal !== null && totalGlobal > 0;
  const showFilterSuffix = hasFilters && hasGlobalCount;

  const suffix = gender === 'f'
    ? `(filtradas de ${totalGlobal})`
    : `(filtrados de ${totalGlobal})`;

  return (
    <div className={`text-xs text-gray-500 font-medium ${className}`}>
      Total: <span className="font-semibold text-gray-800">{total}</span> {noun}
      {showFilterSuffix && (
        <> <span className="text-gray-500 font-normal">{suffix}</span></>
      )}
    </div>
  );
}

