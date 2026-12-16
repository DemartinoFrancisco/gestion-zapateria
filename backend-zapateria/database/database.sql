CREATE DATABASE IF NOT EXISTS zapateria;
USE zapateria;

-- 1. Tabla de Marcas (Independiente)
CREATE TABLE marcas (
    id_marca INT AUTO_INCREMENT PRIMARY KEY,
    nombre_marca VARCHAR(50) NOT NULL UNIQUE,
    activa BOOLEAN NOT NULL DEFAULT TRUE
);

-- 2. Tabla de Categorías (Independiente)
CREATE TABLE categorias (
    id_categoria INT AUTO_INCREMENT PRIMARY KEY,
    nombre_categoria VARCHAR(50) NOT NULL UNIQUE,
    activa BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. Tabla de Modelos (Depende de Marcas y Categorías)
CREATE TABLE modelos_zapatos (
    id_modelo INT AUTO_INCREMENT PRIMARY KEY,
    nombre_modelo VARCHAR(100) NOT NULL,
    id_marca INT NOT NULL,
    id_categoria INT NOT NULL,
    precio_lista DECIMAL(10,2) NOT NULL CHECK (precio_lista > 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    marca_activa BOOLEAN NOT NULL DEFAULT TRUE,
    categoria_activa BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (id_marca) REFERENCES marcas(id_marca),
    FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria)
);

-- 4. Tabla de Inventario/Talles (Depende de Modelos)
CREATE TABLE inventario_talles (
    id_inventario INT AUTO_INCREMENT PRIMARY KEY,
    id_modelo INT NOT NULL,
    talle DECIMAL(4,1) NOT NULL,
    stock_actual INT NOT NULL DEFAULT 0 CONSTRAINT chk_stock_no_negativo CHECK (stock_actual >= 0),
    FOREIGN KEY (id_modelo) REFERENCES modelos_zapatos(id_modelo),
    UNIQUE (id_modelo, talle)
);

-- 5. Tabla de Movimientos (Depende de Inventario/Talles)
CREATE TABLE movimientos_stock (
    id_movimiento INT AUTO_INCREMENT PRIMARY KEY,
    id_inventario INT NOT NULL,
    tipo ENUM('INGRESO', 'SALIDA') NOT NULL,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    fecha_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    observacion VARCHAR(255),
    FOREIGN KEY (id_inventario) REFERENCES inventario_talles(id_inventario) ON DELETE RESTRICT,
    INDEX idx_movimientos_fecha_hora (fecha_hora)
);

ALTER TABLE modelos_zapatos ADD UNIQUE KEY modelo_marca_unico (nombre_modelo, id_marca);

-- 6. Tabla de Usuarios (Independiente)
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
