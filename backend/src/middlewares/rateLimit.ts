import rateLimit from 'express-rate-limit';

/** Rotas /api/auth/*: no máximo 10 requisições por minuto por IP. */
export const authLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Muitas tentativas. Aguarde um minuto e tente novamente.' },
});
