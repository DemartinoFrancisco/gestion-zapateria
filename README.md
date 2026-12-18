# Zapatería Admin — Sistema de Gestión de Stock e Inventario

Sistema full-stack desarrollado para administrar el catálogo de calzado, marcas, categorías, stock por talle y libro de auditoría de movimientos, originado a partir de una necesidad real de un local de calzado de la peatonal de Quilmes.

- 📄 **[Informe Técnico (`Informe-Tecnico-Zapateria.pdf`)](./Informe-Tecnico-Zapateria.pdf)**.
- 🎥 **[Video Demo](https://youtu.be/OKOdTBEkcR4)** — Recorrido rápido por el panel web y la API interactiva.

---

## Stack Tecnológico


- **Backend:** Node.js, NestJS 12, TypeScript 6, Prisma ORM 7, Swagger OpenAPI, autenticación JWT nativa (crypto con scrypt y HMAC-SHA256)
- **Frontend:** JavaScript ES6, React 19, Vite 8, Tailwind CSS 3
- **Base de Datos:** SQL — MySQL 8 (motor InnoDB)
- **Calidad y Testing:** Vitest, Supertest, Playwright

---

## Requisitos Previos

- **Node.js** 20.0+ y **npm**
- **MySQL 8.0+** corriendo en el puerto `3306`

---

## Instalación y Ejecución Local

### 1. Base de Datos
Ejecutar `backend-zapateria/database/database.sql` en MySQL para crear la base de datos `zapateria` y sus 6 tablas.

### 2. Backend (`backend-zapateria`)
Copiar `backend-zapateria/.env.example` como `backend-zapateria/.env` y completar las variables de entorno con tus datos locales.

Ejecutar estos 5 comandos de terminal para encender el servidor por primera vez:
```bash
cd backend-zapateria
npm install
npx prisma generate
npm run seed
npm run start:dev
```

- API: `http://localhost:3000`
- Documentación interactiva Swagger: `http://localhost:3000/api`

### 3. Frontend (`frontend-zapateria`)
Copiar `frontend-zapateria/.env.example` como `frontend-zapateria/.env`.

Ejecutar estos 3 comandos en otra terminal para encender el panel web por primera vez:
```bash
cd frontend-zapateria
npm install
npm run dev
```

- Panel web: `http://localhost:5173`

---

## Scripts de Verificación

| Proyecto | Tests Unitarios / Integración | Tests E2E | Linter | Build |
| :--- | :--- | :--- | :--- | :--- |
| **Backend** (`backend-zapateria`) | `npm test` | `npm run test:e2e` | `npm run lint` | `npm run build` |
| **Frontend** (`frontend-zapateria`) | `npm run test:run` | `npm run test:e2e` | `npm run lint` | `npm run build` |
