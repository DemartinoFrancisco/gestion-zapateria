import CatalogoPage from './CatalogoPage';

export default function Categorias() {
  return (
    <CatalogoPage
      endpoint="/categorias"
      idField="id_categoria"
      nameField="nombre_categoria"
      singular="categoría"
      singularCap="Categoría"
      plural="categorías"
      pluralCap="Categorías"
      gender="f"
      inputPlaceholder="Ej: Zapatillas, Botas, Sandalias..."
      searchPlaceholder="Buscar categoría por nombre o por ID..."
      tableColumnHeader="Nombre de Categoría"
    />
  );
}
