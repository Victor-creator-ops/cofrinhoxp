import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';

/**
 * Cabeçalhos seguros, CORS e limite de payload.
 * Injeção: o corpo é validado com Zod (tipos estritos) e o banco só recebe queries parametrizadas.
 */
export function applySecurityMiddlewares(app: Express): void {
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '10kb' }));
}
