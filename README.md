# Zapatería Admin — Sistema de Gestión de Stock e Inventario

Sistema full-stack para la administración integral de catálogo de calzado, marcas, categorías, inventario físico por talle y libro de auditoría de movimientos (`INGRESO` / `SALIDA`).

---

## Arquitectura y Stack Tecnológico

| Capa | Tecnologías principales |
| :--- | :--- |
| **Backend (`backend-zapateria`)** | NestJS 12, TypeScript 6, Prisma ORM 7 (`@prisma/adapter-mariadb`), `class-validator` / `class-transformer`, Swagger OpenAPI (`/api`), Vitest + Supertest |
| **Frontend (`frontend-zapateria`)** | React 19, Vite 8, Tailwind CSS 3, React Router 7, React Hook Form 7, Axios, Vitest + Testing Library + Playwright |
| **Base de Datos** | MySQL 8 / MariaDB con integridad referencial estricta y constraints de dominio |

```text
proyecto-stock/
├── backend-zapateria/
│   ├── database/
│   │   └── database.sql               # Esquema completo de la base de datos MySQL
│   ├── prisma/
│   │   ├── schema.prisma              # Modelo Prisma sincronizado con MySQL
│   │   └── seed.mjs                   # Script de inicialización de tabla y usuario administrador
│   ├── src/
│   │   ├── auth/                      # Autenticación JWT (12hs), hashing scrypt y Guard global
│   │   ├── common/                    # Paginación compartida, @Trim(), parseBoolean
│   │   ├── prisma/                    # PrismaService con validación fail-fast de entorno
│   │   ├── marcas/                    # CRUD + estado propio (activa) + cascada a modelos
│   │   ├── categorias/                # CRUD + estado propio (activa) + cascada a modelos
│   │   ├── zapatos/                   # CRUD, ajuste masivo O(1), baja lógica y física segura
│   │   ├── stock/                     # Talles por modelo y control de existencias
│   │   └── movimientos/               # Registro transaccional y consulta paginada unificada
│   └── test/                          # Suite E2E con base real y prueba de concurrencia
└── frontend-zapateria/
    ├── src/
    │   ├── api/                       # Cliente Axios centralizado con interceptores JWT y 401
    │   ├── components/                # Autocomplete server-side, Pagination, Toast, ConfirmModal, ProtectedRoute, ErrorBoundary
    │   ├── context/                   # AuthContext (gestión de sesión de 12 horas)
    │   ├── hooks/                     # useAuth, useToast
    │   └── pages/                     # Login, Zapatos, Stock, Movimientos y CatalogoPage (Marcas / Categorías)
    └── test/                          # Suite E2E en navegador real (Playwright) con autolimpieza
```

---

## Garantías Técnicas y Reglas de Integridad

- **Prevención de stock negativo y *race conditions* en doble capa:**
  1. **Capa transaccional (`MovimientosService.create`):** los egresos (`SALIDA`) ejecutan un `updateMany` atómico condicional (`WHERE id_inventario = ? AND stock_actual >= ?`) dentro de `$transaction`. Si dos ventas concurrentes compiten por las últimas unidades, MySQL serializa el bloqueo de fila y rechaza el excedente con `400 Bad Request`.
  2. **Capa física (`inventario_talles`):** restricción `CONSTRAINT chk_stock_no_negativo CHECK (stock_actual >= 0)` en el motor SQL.
- **Ciclo de vida consistente de catálogos:**
  - `marcas` y `categorias` poseen columna propia `activa BOOLEAN NOT NULL DEFAULT TRUE` sincronizada transaccionalmente con las banderas desnormalizadas `marca_activa` y `categoria_activa` de `modelos_zapatos` tanto en operaciones en cascada como al crear o editar un modelo.
  - Cuando un modelo, su marca o su categoría están inactivos, el sistema **bloquea nuevos `INGRESO`s** de mercadería pero **permite `SALIDA`s** para liquidar el stock físico remanente.
- **Eliminación física segura vs. baja lógica:**
  - `PATCH /zapatos/:id/inactivar` y `PATCH /zapatos/:id/activar` gestionan la disponibilidad comercial preservando el historial.
  - `DELETE /zapatos/:id`, `DELETE /marcas/:id`, `DELETE /categorias/:id` y `DELETE /stock/:id` solo permiten borrado físico cuando el registro fue cargado por error y no posee dependencias hijas (`409 Conflict` en caso contrario).
- **Ajuste masivo de precios `O(1)` en SQL:** `PATCH /zapatos/ajustar-precios` actualiza precios mediante una única sentencia parametrizada `$executeRaw` con `ROUND(precio_lista * factor, 2)` y validación previa para impedir precios resultantes `<= 0`.
- **Búsqueda y paginación 100% delegadas a MySQL:** todos los listados y selectores con autocompletado consultan al servidor con paginación acotada (`limit <= 100`), evitando descargas masivas y filtrados parciales en memoria.

---

## Requisitos Previos

- **Node.js** `>= 20` y **npm**
- **MySQL 8.0+** (local o en contenedor Docker sobre el puerto `3306`)

---

## Configuración e Instalación

### 1. Inicializar la Base de Datos

Ejecutar `backend-zapateria/database/database.sql` en tu cliente SQL (DBeaver, MySQL Workbench o CLI). El script incluye `CREATE DATABASE IF NOT EXISTS zapateria; USE zapateria;` y crea todas las tablas, índices y restricciones.

### 2. Configurar el Backend

```bash
cd backend-zapateria
npm install
```

Crear el archivo `backend-zapateria/.env` a partir de `backend-zapateria/.env.example` completando tus credenciales locales:

```env
DATABASE_URL="mysql://USUARIO:CONTRASEÑA@localhost:3306/zapateria?allowPublicKeyRetrieval=true"

DB_HOST=localhost
DB_PORT=3306
DB_USER=USUARIO
DB_PASSWORD=CONTRASEÑA
DB_NAME=zapateria

PORT=3000
FRONTEND_URL=http://localhost:5173

JWT_SECRET=reemplazar_por_una_clave_secreta_larga_y_segura
INITIAL_ADMIN_USER=TU_USUARIO_ADMIN
INITIAL_ADMIN_PASSWORD=TU_CONTRASEÑA_ADMIN
INITIAL_ADMIN_NAME=Administrador
```

Generar el cliente de Prisma, crear el usuario inicial configurado en `.env` e iniciar el servidor en modo desarrollo:

```bash
npx prisma generate
npm run seed
npm run start:dev
```

- API disponible en: `http://localhost:3000`
- Healthcheck de base de datos: `http://localhost:3000/health`
- Documentación interactiva Swagger: `http://localhost:3000/api`

### 3. Configurar el Frontend

En otra terminal:

```bash
cd frontend-zapateria
npm install
```

Crear `frontend-zapateria/.env` tomando como plantilla `frontend-zapateria/.env.example`:

```env
VITE_API_URL=http://localhost:3000
```

Iniciar el servidor de desarrollo de Vite:

```bash
npm run dev
```

- Panel web disponible en: `http://localhost:5173`

---

## Scripts de Verificación y Testing

### Backend (`cd backend-zapateria`)

| Comando | Descripción |
| :--- | :--- |
| `npm test` | Ejecuta la suite completa de tests unitarios con Vitest |
| `npm run test:e2e` | Ejecuta tests E2E con Supertest contra MySQL real (incluye test de 6 `SALIDA`s concurrentes) |
| `npm run lint` | Ejecuta análisis estático tipado con `oxlint --type-aware` |
| `npm run build` | Compila el proyecto NestJS en `dist/` |

### Frontend (`cd frontend-zapateria`)

| Comando | Descripción |
| :--- | :--- |
| `npm run test:run` | Ejecuta todos los tests unitarios y de integración de componentes/páginas con Vitest |
| `npm run test:e2e` | Ejecuta los 4 flujos E2E en Chromium con Playwright (levanta o reutiliza `:3000` y `:5173` y limpia los datos creados al finalizar) |
| `npm run lint` | Ejecuta análisis estático con `oxlint` |
| `npm run build` | Genera el bundle de producción con Vite (code-splitting por ruta mediante `React.lazy`) |

---

## Seguridad y Preparación para Repositorio Público / Deploy

- Los archivos `.env` de ambos proyectos están excluidos en `.gitignore`; solo se versionan plantillas `.env.example` sin secretos.
- `PrismaService` valida la presencia de `DB_HOST`, `DB_USER` y `DB_NAME` al arrancar (*fail-fast*), sin credenciales hardcodeadas de respaldo.
- `ValidationPipe` global activo con `transform: true`, `whitelist: true` y `forbidNonWhitelisted: true`.
- CORS restringido al origen configurado en `FRONTEND_URL`.

