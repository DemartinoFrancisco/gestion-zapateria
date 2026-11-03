# Frontend Zapatería — SPA (React 19 + Vite + Tailwind CSS v4)

Aplicación web de gestión de catálogo, stock por talles y auditoría de movimientos para zapatería, construida con **React 19**, **Vite 8**, **Tailwind CSS v4**, **React Hook Form** y **Axios**.

Para la guía completa del monorepo (instalación de base de datos, backend y arquitectura general), consultá el [`README.md` principal](../README.md).

---

## Pantallas y Componentes Clave

- **Marcas y Categorías (`CatalogoPage.jsx`)**: Gestión unificada de catálogos maestros con búsqueda paginada, edición inline, baja/reactivación en cascada de modelos asociados y eliminación física segura.
- **Zapatos (`Zapatos.jsx`)**: Administración de modelos con filtros server-side combinados, alta/edición, baja lógica, eliminación física (para errores de carga sin talles) y modal de ajuste masivo de precios porcentual.
- **Stock (`Stock.jsx`)**: Gestión de talles (`30` a `50`, enteros y `.5`) y existencias por modelo con buscador predictivo remoto (`SearchableAutocompleteInput.jsx`).
- **Movimientos (`Movimientos.jsx`)**: Historial auditable de ingresos y egresos con filtros por marca, categoría, modelo, talle específico, rango de fechas y tipo de operación.
- **Resiliencia y UX**: `ErrorBoundary` global, cancelación automática de peticiones en vuelo con `AbortController`, notificaciones `Toast` accesibles y modales de confirmación (`ConfirmModal`) con soporte de teclado (`Escape`, `aria-modal`, `aria-selected`).

---

## Configuración Rápida

1. Instalá las dependencias:
   ```bash
   npm install
   ```
2. *(Opcional)* Configurá la URL del backend creando un archivo `.env` con `VITE_API_URL=http://localhost:3000` (valor utilizado por defecto).

---

## Scripts Disponibles

```bash
# Servidor de desarrollo (http://localhost:5173)
npm run dev

# Build de producción (dist/)
npm run build
npm run preview

# Linter (oxlint)
npm run lint

# Tests unitarios y de integración de componentes (Vitest + Testing Library)
npm run test:run
npm run test:cov

# Tests End-to-End en navegador real (Playwright)
npm run test:e2e
```
