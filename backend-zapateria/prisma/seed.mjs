import 'dotenv/config';
import { randomBytes, scryptSync } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

// Reglas de creación de usuarios administradores (configurados en .env):
// - INITIAL_ADMIN_USER: distingue mayúsculas y minúsculas (utf8mb4_bin), máximo 10 caracteres.
// - INITIAL_ADMIN_PASSWORD: distingue mayúsculas y minúsculas, mínimo 1 mayúscula,
//   1 minúscula y 1 número, máximo 10 caracteres.
const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{1,10}$/;

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derivedKey}`;
}

async function main() {
  const host = process.env.DB_HOST?.trim();
  const user = process.env.DB_USER?.trim();
  const database = process.env.DB_NAME?.trim();

  if (!host || !user || !database) {
    throw new Error(
      'Faltan variables de entorno de base de datos (DB_HOST, DB_USER, DB_NAME) en el archivo .env.',
    );
  }

  const username = process.env.INITIAL_ADMIN_USER?.trim();
  const rawPassword = process.env.INITIAL_ADMIN_PASSWORD;

  if (!username || !rawPassword) {
    throw new Error(
      'Faltan variables INITIAL_ADMIN_USER o INITIAL_ADMIN_PASSWORD en el archivo .env.',
    );
  }

  if (username.length > 10) {
    throw new Error(
      'INITIAL_ADMIN_USER no puede superar los 10 caracteres.',
    );
  }

  if (!PASSWORD_POLICY_REGEX.test(rawPassword)) {
    throw new Error(
      'INITIAL_ADMIN_PASSWORD debe tener máximo 10 caracteres e incluir al menos 1 mayúscula, 1 minúscula y 1 número.',
    );
  }

  const nombre = process.env.INITIAL_ADMIN_NAME?.trim() || username;

  const useSsl = process.env.DB_SSL?.trim().toLowerCase() === 'true';

  const adapter = new PrismaMariaDb({
    host,
    port: Number(process.env.DB_PORT ?? 3306),
    user,
    password: process.env.DB_PASSWORD ?? '',
    database,
    allowPublicKeyRetrieval: true,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });

  const prisma = new PrismaClient({ adapter });

  try {
    await prisma.$connect();

    // Aseguramos que la tabla usuarios exista en MySQL sin borrar datos previos
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id_usuario INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        nombre VARCHAR(100) NOT NULL,
        activo BOOLEAN NOT NULL DEFAULT TRUE,
        fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const password_hash = hashPassword(rawPassword);

    const usuario = await prisma.usuarios.upsert({
      where: { username },
      update: {
        password_hash,
        nombre,
        activo: true,
      },
      create: {
        username,
        password_hash,
        nombre,
        activo: true,
      },
    });

    console.log(
      `✔ Usuario inicial configurado con éxito: "${usuario.username}" (ID: ${usuario.id_usuario})`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Error al ejecutar el seed de usuarios:', err);
  process.exit(1);
});
