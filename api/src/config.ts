const MIN_JWT_SECRET_LENGTH = 32;

const PLACEHOLDER_SECRETS = new Set([
  'cambia-esto-por-un-secreto-de-al-menos-32-caracteres',
  'cambia-esto-por-un-secreto-largo',
]);

const DEFAULT_DEV_ORIGINS = ['http://localhost:8081'];

function parseOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function getAllowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const configured = parseOrigins(env.CORS_ORIGIN);
  if (configured.length > 0) return configured;
  if (env.NODE_ENV === 'production') return [];
  return [...DEFAULT_DEV_ORIGINS];
}

export function assertConfig(env: NodeJS.ProcessEnv = process.env): void {
  const secret = env.JWT_SECRET?.trim() ?? '';
  if (!secret) {
    throw new Error('JWT_SECRET es obligatorio y debe tener al menos 32 caracteres.');
  }
  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET debe tener al menos ${MIN_JWT_SECRET_LENGTH} caracteres.`);
  }
  if (PLACEHOLDER_SECRETS.has(secret)) {
    throw new Error('JWT_SECRET no puede usar el valor de ejemplo de .env.example.');
  }

  const origins = parseOrigins(env.CORS_ORIGIN);
  if (origins.includes('*')) {
    throw new Error('CORS_ORIGIN no puede usar "*" (debe especificar orígenes permitidos).');
  }
  if (env.NODE_ENV === 'production' && origins.length === 0) {
    throw new Error('CORS_ORIGIN es obligatorio en producción.');
  }
}
