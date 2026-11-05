import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test, expect } from '@playwright/test';

/**
 * Suite de Pruebas End-to-End (E2E) con Playwright
 * Ejecuta en un navegador real los 4 flujos centrales del ciclo de vida del inventario:
 * 1. Catálogos: Alta de Marca -> Alta de Categoría -> Alta de Modelo asociado.
 * 2. Inventario: Alta de nuevo talle con stock inicial en 0.
 * 3. Auditoría: Registro de ingreso de mercadería (+10 un.) -> Verificación de stock e historial.
 * 4. Control de Stock: Validación de egreso superior al stock disponible (bloqueo preventivo).
 *
 * Incluye hook `afterAll` de limpieza transaccional en MySQL para no dejar registros
 * residuales (`E2E <timestamp>`) tras cada ejecución.
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadBackendEnv() {
  const envPath = path.resolve(__dirname, '../../backend-zapateria/.env');
  const vars = {};
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      vars[key] = val;
    }
  }
  return {
    host: process.env.DB_HOST || vars.DB_HOST,
    port: Number(process.env.DB_PORT || vars.DB_PORT || 3306),
    user: process.env.DB_USER || vars.DB_USER,
    password: process.env.DB_PASSWORD ?? vars.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || vars.DB_NAME,
    adminUser: process.env.INITIAL_ADMIN_USER || vars.INITIAL_ADMIN_USER,
    adminPassword: process.env.INITIAL_ADMIN_PASSWORD || vars.INITIAL_ADMIN_PASSWORD,
  };
}

async function cleanupE2ERecords({ nombreMarca, nombreCategoria }) {
  const dbConfig = loadBackendEnv();
  if (!dbConfig.host || !dbConfig.user || !dbConfig.database) return;

  const mariadbPath = path.resolve(
    __dirname,
    '../../backend-zapateria/node_modules/mariadb/promise.js',
  );
  if (!fs.existsSync(mariadbPath)) return;

  const mariadbMod = await import(pathToFileURL(mariadbPath).href);
  const mariadb = mariadbMod.default ?? mariadbMod;

  let conn;
  try {
    conn = await mariadb.createConnection({
      ...dbConfig,
      allowPublicKeyRetrieval: true,
    });

    await conn.query(
      `DELETE mov FROM movimientos_stock mov
       INNER JOIN inventario_talles inv ON mov.id_inventario = inv.id_inventario
       INNER JOIN modelos_zapatos modz ON inv.id_modelo = modz.id_modelo
       INNER JOIN marcas m ON modz.id_marca = m.id_marca
       WHERE m.nombre_marca = ?`,
      [nombreMarca],
    );

    await conn.query(
      `DELETE inv FROM inventario_talles inv
       INNER JOIN modelos_zapatos modz ON inv.id_modelo = modz.id_modelo
       INNER JOIN marcas m ON modz.id_marca = m.id_marca
       WHERE m.nombre_marca = ?`,
      [nombreMarca],
    );

    await conn.query(
      `DELETE modz FROM modelos_zapatos modz
       INNER JOIN marcas m ON modz.id_marca = m.id_marca
       WHERE m.nombre_marca = ?`,
      [nombreMarca],
    );

    await conn.query('DELETE FROM marcas WHERE nombre_marca = ?', [nombreMarca]);
    await conn.query('DELETE FROM categorias WHERE nombre_categoria = ?', [nombreCategoria]);
  } catch (err) {
    console.warn('Advertencia durante la limpieza post-E2E en MySQL:', err);
  } finally {
    if (conn) {
      await conn.end();
    }
  }
}

test.describe.serial('Flujos Principales de Negocio (E2E)', () => {
  const timestamp = Date.now();
  const nombreMarca = `Marca E2E ${timestamp}`;
  const nombreCategoria = `Cat E2E ${timestamp}`;
  const nombreModelo = `Modelo E2E ${timestamp}`;
  const tallePrueba = '42';

  test.afterAll(async () => {
    await cleanupE2ERecords({ nombreMarca, nombreCategoria });
  });

  test.beforeEach(async ({ page }) => {
    const { adminUser, adminPassword } = loadBackendEnv();
    await page.goto('/login');
    await page.getByLabel(/usuario/i).fill(adminUser);
    await page.getByLabel(/contraseña/i).fill(adminPassword);
    await page.getByRole('button', { name: /iniciar sesión/i }).click();
    await expect(page).not.toHaveURL(/\/login/);
  });

  test('Flujo 1: Crear Marca -> Crear Categoría -> Crear Modelo con esa marca y categoría', async ({ page }) => {
    // 1. ARRANGE
    await page.goto('/marcas');

    // Ajustar paginación a 100 tras finalizar la carga inicial para visibilizar registros nuevos
    const selectPaginacionMarcas = page.locator('select').first();
    await expect(selectPaginacionMarcas).toBeEnabled();
    await selectPaginacionMarcas.selectOption('100');

    // 2. ACT - Crear Marca
    await page.getByRole('button', { name: /nueva marca/i }).click();
    const modalMarca = page.locator('.fixed');
    await modalMarca.getByPlaceholder('Ej: Puma, Reebok, Nike...').fill(nombreMarca);
    await modalMarca.getByRole('button', { name: /guardar marca/i }).click();

    // 3. ASSERT - Marca creada
    await expect(page.getByText(/creada exitosamente/i)).toBeVisible();
    await expect(page.getByRole('cell', { name: nombreMarca })).toBeVisible();

    // 2. ACT - Crear Categoría
    await page.goto('/categorias');

    const selectPaginacionCat = page.locator('select').first();
    await expect(selectPaginacionCat).toBeEnabled();
    await selectPaginacionCat.selectOption('100');

    await page.getByRole('button', { name: /nueva categoría/i }).click();
    const modalCat = page.locator('.fixed');
    await modalCat.getByPlaceholder('Ej: Zapatillas, Botas, Sandalias...').fill(nombreCategoria);
    await modalCat.getByRole('button', { name: /guardar categor[ií]a/i }).click();

    // 3. ASSERT - Categoría creada
    await expect(page.getByText(/creada exitosamente/i)).toBeVisible();
    await expect(page.getByRole('cell', { name: nombreCategoria })).toBeVisible();

    // 2. ACT - Crear Modelo de Zapato asociando la Marca y Categoría
    await page.goto('/zapatos');
    await page.getByRole('button', { name: /nuevo zapato/i }).click();
    const modalZapato = page.locator('.fixed');

    // Nombre del modelo
    await modalZapato.getByPlaceholder('Ej: Air Max 90, Ultraboost, Classic...').fill(nombreModelo);

    // Seleccionar Marca en Autocomplete
    const inputMarca = modalZapato.getByPlaceholder('Ej: Nike, Adidas...');
    await inputMarca.click();
    await inputMarca.fill(nombreMarca);
    await modalZapato.locator('span.truncate', { hasText: nombreMarca }).first().click();

    // Seleccionar Categoría en Autocomplete
    const inputCat = modalZapato.getByPlaceholder('Ej: Running, Urbana...');
    await inputCat.click();
    await inputCat.fill(nombreCategoria);
    await modalZapato.locator('span.truncate', { hasText: nombreCategoria }).first().click();

    // Precio de lista
    const inputPrecio = modalZapato.locator('input#precio_lista');
    await inputPrecio.fill('55000');

    // Guardar Zapato
    await modalZapato.getByRole('button', { name: /guardar zapato/i }).click();

    // 3. ASSERT - Zapato creado
    await expect(page.getByText(/creado exitosamente/i)).toBeVisible();

    // Filtrar por la marca creada para encontrar el modelo en la tabla
    const filterMarcaZapato = page.locator('form').getByPlaceholder('Ej: Nike, Puma...');
    await filterMarcaZapato.click();
    await filterMarcaZapato.fill(nombreMarca);
    await page.locator('span.truncate', { hasText: nombreMarca }).first().click();
    await page.getByRole('button', { name: /^buscar$/i }).click();

    await expect(page.getByRole('cell', { name: nombreModelo })).toBeVisible();
  });

  test('Flujo 2: Ir a Stock -> Dar de alta un nuevo talle para ese modelo con stock inicial 0', async ({ page }) => {
    // 1. ARRANGE
    await page.goto('/stock');

    // 2. ACT
    await page.getByRole('button', { name: /registrar talle/i }).click();
    const modalStock = page.locator('.fixed');

    // Seleccionar Marca
    const inputMarca = modalStock.getByPlaceholder('Ej: Nike, Adidas...');
    await inputMarca.click();
    await inputMarca.fill(nombreMarca);
    await modalStock.locator('span.truncate', { hasText: nombreMarca }).first().click();

    // Seleccionar Modelo
    const inputModelo = modalStock.getByPlaceholder('Buscar modelo por nombre...');
    await inputModelo.click();
    await inputModelo.fill(nombreModelo);
    await modalStock.locator('span.truncate', { hasText: nombreModelo }).first().click();

    // Ingresar Talle (42)
    const inputTalle = modalStock.locator('#modal_talle');
    await inputTalle.fill(tallePrueba);

    // Guardar Talle
    await modalStock.getByRole('button', { name: /guardar talle/i }).click();

    // 3. ASSERT - Talle registrado
    await expect(page.getByText(/registrado exitosamente/i)).toBeVisible();

    // Filtramos por la marca creada para localizar la fila rápidamente
    const filterMarca = page.locator('form').getByPlaceholder('Ej: Nike, Puma...');
    await filterMarca.click();
    await filterMarca.fill(nombreMarca);
    await page.locator('span.truncate', { hasText: nombreMarca }).first().click();
    await page.getByRole('button', { name: /^buscar$/i }).click();

    const fila = page.locator('tr', { hasText: nombreModelo }).first();
    await expect(fila).toBeVisible();
    await expect(fila).toContainText(tallePrueba);
    await expect(fila).toContainText('0 unidades (Sin stock)');
  });

  test('Flujo 3: Ir a Movimientos -> Registrar ingreso (+10 unidades) -> verificar aumento en Stock e Historial', async ({ page }) => {
    // 1. ARRANGE
    await page.goto('/movimientos');

    // 2. ACT
    await page.getByRole('button', { name: /registrar movimiento/i }).click();
    const modalMov = page.locator('.fixed');

    // Seleccionar Marca
    const inputMarca = modalMov.getByPlaceholder('Ej: Nike, Adidas...');
    await inputMarca.click();
    await inputMarca.fill(nombreMarca);
    await modalMov.locator('span.truncate', { hasText: nombreMarca }).first().click();

    // Seleccionar Modelo
    const inputModelo = modalMov.getByPlaceholder('Buscar modelo por nombre...');
    await inputModelo.click();
    await inputModelo.fill(nombreModelo);
    await modalMov.locator('span.truncate', { hasText: nombreModelo }).first().click();

    // Esperar a que se cargue el selector de talle del modelo
    const selectTalle = modalMov.locator('#modal-talle');
    await expect(selectTalle).toBeVisible();
    await expect(selectTalle).toContainText('Talle 42');

    // Tipo de operación: Ingreso (ya está activo por defecto)
    // Cantidad: 10
    const inputCantidad = modalMov.locator('#modal-cantidad');
    await inputCantidad.fill('10');

    // Observación
    const inputObs = modalMov.locator('#modal-observacion');
    await inputObs.fill('Ingreso inicial de prueba E2E');

    // Registrar Movimiento
    await modalMov.getByRole('button', { name: /^registrar movimiento$/i }).click();

    // 3. ASSERT - Verificación en Historial de Movimientos
    await expect(page.getByText(/registrado con éxito/i)).toBeVisible();

    const filaMovimiento = page.locator('tr', { hasText: nombreModelo }).first();
    await expect(filaMovimiento).toBeVisible();
    await expect(filaMovimiento).toContainText('INGRESO');
    await expect(filaMovimiento).toContainText('+10');

    // Verificación en la pantalla de Stock
    await page.goto('/stock');
    const filterMarcaStock = page.locator('form').getByPlaceholder('Ej: Nike, Puma...');
    await filterMarcaStock.click();
    await filterMarcaStock.fill(nombreMarca);
    await page.locator('span.truncate', { hasText: nombreMarca }).first().click();
    await page.getByRole('button', { name: /^buscar$/i }).click();

    const filaStock = page.locator('tr', { hasText: nombreModelo }).first();
    await expect(filaStock).toBeVisible();
    await expect(filaStock).toContainText('10 unidades');
  });

  test('Flujo 4: Intentar registrar un egreso mayor al stock disponible y comprobar rechazo preventivo', async ({ page }) => {
    // 1. ARRANGE
    await page.goto('/movimientos');

    // 2. ACT
    await page.getByRole('button', { name: /registrar movimiento/i }).click();
    const modalMov = page.locator('.fixed');

    // Seleccionar Marca
    const inputMarca = modalMov.getByPlaceholder('Ej: Nike, Adidas...');
    await inputMarca.click();
    await inputMarca.fill(nombreMarca);
    await modalMov.locator('span.truncate', { hasText: nombreMarca }).first().click();

    // Seleccionar Modelo
    const inputModelo = modalMov.getByPlaceholder('Buscar modelo por nombre...');
    await inputModelo.click();
    await inputModelo.fill(nombreModelo);
    await modalMov.locator('span.truncate', { hasText: nombreModelo }).first().click();

    // Esperar talle cargado
    const selectTalle = modalMov.locator('#modal-talle');
    await expect(selectTalle).toBeVisible();
    await expect(selectTalle).toContainText('Talle 42');

    // Seleccionar Tipo: Egreso (SALIDA)
    await modalMov.getByRole('button', { name: /egreso/i }).click();

    // Ingresar cantidad mayor al stock disponible (stock es 10, ingresamos 15)
    const inputCantidad = modalMov.locator('#modal-cantidad');
    await inputCantidad.fill('15');

    // 3. ASSERT - Validación preventiva reactiva
    await expect(page.getByText(/supera el stock disponible/i)).toBeVisible();

    // Intentar presionar Registrar Movimiento debe bloquearse
    await modalMov.getByRole('button', { name: /^registrar movimiento$/i }).click();
    await expect(page.getByText('Faltan completar campos obligatorios')).toBeVisible();

    // Cerrar el modal sin guardar
    await modalMov.getByRole('button', { name: /cancelar/i }).click();
    await expect(page.getByRole('heading', { name: /registrar movimiento/i })).not.toBeVisible();
  });
});
