import rateLimit, { type RateLimitRequestHandler } from 'express-rate-limit';

const WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX = 10;

function configuredMax(): number {
  const raw = Number(process.env.AUTH_RATE_LIMIT_MAX);
  return Number.isInteger(raw) && raw > 0 ? raw : DEFAULT_MAX;
}

export function createAuthRateLimiter(max?: number): RateLimitRequestHandler {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit: max ?? configuredMax(),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiados intentos. Prueba más tarde.' },
  });
}

export const loginRateLimiter = createAuthRateLimiter();
export const forgotRateLimiter = createAuthRateLimiter();
