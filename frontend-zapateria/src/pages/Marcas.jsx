import CatalogoTemplate from '../components/templates/CatalogoTemplate';

export default function Marcas() {
  return (
    <CatalogoTemplate
      endpoint="/marcas"
      idField="id_marca"
      nameField="nombre_marca"
      singular="marca"
      singularCap="Marca"
      plural="marcas"
      pluralCap="Marcas"
      gender="f"
      inputPlaceholder="Ej: Puma, Reebok, Nike..."
      searchPlaceholder="Buscar marca por nombre o por ID..."
      tableColumnHeader="Nombre de Marca"
    />
  );
}
