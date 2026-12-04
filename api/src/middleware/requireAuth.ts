import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

const AUTH_REQUIRED = 'Autenticación requerida.';
const EXPIRED = 'Tu sesión expiró. Inicia sesión nuevamente.';

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.header('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/.exec(header);
  if (!match) {
    res.status(401).json({ error: AUTH_REQUIRED });
    return;
  }
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'Error interno del servidor' });
    return;
  }
  try {
    const payload = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
    const userId = userIdFrom(payload);
    if (userId === null) {
      res.status(401).json({ error: EXPIRED });
      return;
    }
    req.userId = userId;
    next();
  } catch {
    res.status(401).json({ error: EXPIRED });
  }
}

function userIdFrom(payload: unknown): number | null {
  if (typeof payload !== 'object' || payload === null || !('sub' in payload)) return null;
  const sub = payload.sub;
  const userId = typeof sub === 'number' ? sub : typeof sub === 'string' ? Number(sub) : NaN;
  if (!Number.isInteger(userId) || userId <= 0) return null;
  return userId;
}
