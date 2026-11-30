import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ message: 'Rota não encontrada.' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const erros = err.issues.map((issue) => ({ campo: issue.path.join('.'), mensagem: issue.message }));
    res.status(400).json({ message: erros[0]?.mensagem ?? 'Dados inválidos.', erros });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({ message: err.message, ...(err.details ? { detalhes: err.details } : {}) });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ message: 'JSON inválido no corpo da requisição.' });
    return;
  }

  const codigo = typeof err === 'object' && err !== null ? (err as { code?: unknown }).code : undefined;
  if (typeof codigo === 'string') {
    // Erros levantados pelas stored procedures/triggers (SQLSTATE CX***) e constraints do PostgreSQL.
    const mapa: Record<string, number> = {
      CX404: 404,
      CX409: 409,
      CX422: 422,
      '23505': 409, // unique_violation
      '23503': 409, // foreign_key_violation
      '23514': 400, // check_violation
      '22P02': 400, // invalid_text_representation (ex.: UUID inválido)
      '22003': 400, // numeric_value_out_of_range
    };
    const status = mapa[codigo];
    if (status) {
      const mensagem = codigo.startsWith('CX') ? (err as Error).message : status === 409 ? 'Registro já existe ou em conflito.' : 'Dados inválidos.';
      res.status(status).json({ message: mensagem });
      return;
    }
  }

  if (typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({ message: 'Payload muito grande.' });
    return;
  }

  console.error('[erro]', err);
  res.status(500).json({ message: 'Erro interno do servidor.' });
};
