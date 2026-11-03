# Backend Zapatería — API REST (NestJS + Prisma + MySQL)

API RESTful del sistema de gestión de inventario y stock de zapatería, construida con **NestJS 12**, **Prisma 7** (`@prisma/adapter-mariadb`) y **MySQL 8**.

Para la guía completa del monorepo (esquema de base de datos, arquitectura general y pruebas E2E con Playwright), consultá el [`README.md` principal](../README.md).

---

## Módulos de Dominio

- **`/marcas`** — Alta, edición, eliminación física segura y cascada lógica de zapatos por marca (`inactivar-zapatos` / `activar-zapatos`).
- **`/categorias`** — Alta, edición, eliminación física segura y cascada lógica de zapatos por categoría (`inactivar-zapatos` / `activar-zapatos`).
- **`/zapatos`** — Catálogo de modelos con triple visibilidad (`activo`, `marca_activa`, `categoria_activa`), alta/edición sincronizada, baja/reactivación individual, borrado físico seguro (solo sin talles) y ajuste masivo de precios atómico en SQL (`PATCH /zapatos/ajustar-precios`).
- **`/stock`** — Inventario de talles por modelo (`30.0` a `50.0` con medios puntos `.5`), filtros combinados y eliminación física protegida contra historial de movimientos.
- **`/movimientos`** — Libro mayor auditable de ingresos (`INGRESO`) y egresos (`SALIDA`) ejecutado en transacciones atómicas (`$transaction`) con bloqueo condicional anti-stock negativo.

---

## Configuración Rápida

1. Copiá el archivo de variables de entorno:
   ```bash
   cp .env.example .env
   ```
2. Configurá `DATABASE_URL`, `PORT` (por defecto `3000`) y `CORS_ORIGIN` (por defecto `http://localhost:5173`).
3. Instalá dependencias y generá el cliente Prisma:
   ```bash
   npm install
   npx prisma generate
   ```

---

## Scripts Disponibles

```bash
# Desarrollo con recarga en caliente
npm run start:dev

# Compilación a producción (dist/)
npm run build
npm run start:prod

# Linter estático con tipado (oxlint)
npm run lint

# Tests unitarios (Vitest)
npm test
npm run test:cov

# Tests E2E de API (Vitest + Supertest contra MySQL)
npm run test:e2e
```

---

## Documentación OpenAPI (Swagger)

Con el servidor encendido, la documentación interactiva se encuentra disponible en:
- `http://localhost:3000/api`
