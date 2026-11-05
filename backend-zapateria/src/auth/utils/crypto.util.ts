import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_KEYLEN = 64;

/**
 * Genera un hash(código) seguro de contraseña usando scrypt con salt(código aleatorio) de 16 bytes.
 * Formato persistido: `scrypt$<salt_hex>$<hash_hex>`
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derivedKey}`;
}

/**
 * Verifica una contraseña en texto plano contra un hash almacenado de forma resistente a timing attacks(tarda lo mismo en comparar cada carácter, por lo que un atancante no puede hacer deducciones midiendo el tiempo que se tarda en aceptar o rechazar una contraseña).
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, salt, originalHashHex] = parts;
  if (!salt || !originalHashHex) return false;

  try {
    const expectedBuffer = Buffer.from(originalHashHex, 'hex');
    const actualBuffer = scryptSync(password, salt, SCRYPT_KEYLEN);
    if (expectedBuffer.length !== actualBuffer.length) return false;
    return timingSafeEqual(expectedBuffer, actualBuffer);
  } catch {
    return false;
  }
}

export interface JwtPayload {
  sub: number;
  username: string;
  nombre: string;
  iat?: number;
  exp?: number;
}

/**
 * Firma un JSON Web Token (RFC 7519)(pase digital(que contiene data como username,duración(12 horas), firma criptográfica, etc)) que el backend le da al navegador cuando inicias sesión bien) con algoritmo HS256.
 * @param payload Datos del usuario a incluir en el token
 * @param secret Clave secreta de firma
 * @param expiresInSeconds Tiempo de expiración en segundos (por defecto 12 horas = 43200s)
 */
export function signJwt(
  payload: Omit<JwtPayload, 'iat' | 'exp'>,
  secret: string,
  expiresInSeconds = 12 * 60 * 60,
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const fullPayload: JwtPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const unsignedToken = `${encodedHeader}.${encodedPayload}`;

  const signature = createHmac('sha256', secret).update(unsignedToken).digest('base64url');
  return `${unsignedToken}.${signature}`;
}

/**
 * Verifica la firma y vigencia temporal de un token JWT HS256.
 * Lanza un Error si el token fue adulterado, tiene formato inválido o expiró.
 */
export function verifyJwt(token: string, secret: string): JwtPayload {
  if (!token || typeof token !== 'string') {
    throw new Error('Token vacío o inválido');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Formato de token JWT inválido');
  }

  const [encodedHeader, encodedPayload, signature] = parts;
  const unsignedToken = `${encodedHeader}.${encodedPayload}`;
  const expectedSignature = createHmac('sha256', secret)
    .update(unsignedToken)
    .digest('base64url');

  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);
  if (sigBuffer.length !== expectedBuffer.length || !timingSafeEqual(sigBuffer, expectedBuffer)) {
    throw new Error('Firma de token JWT inválida');
  }

  const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString('utf8'));
  if (header?.alg !== 'HS256') {
    throw new Error('Algoritmo de token JWT no soportado');
  }

  const payload = JSON.parse(
    Buffer.from(encodedPayload, 'base64url').toString('utf8'),
  ) as JwtPayload;

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= now) {
    throw new Error('El token JWT ha expirado');
  }

  return payload;
}

