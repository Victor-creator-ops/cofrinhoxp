import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

/** Exige `Authorization: Bearer <token>` e popula req.user. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new AppError(401, 'Token de autenticação ausente.'));
  }

  try {
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || typeof payload.sub !== 'string') {
      throw new Error('payload inválido');
    }
    req.user = { id: payload.sub, role: payload.role === 'ADMIN' ? 'ADMIN' : 'USER' };
    return next();
  } catch {
    return next(new AppError(401, 'Token inválido ou expirado.'));
  }
};
