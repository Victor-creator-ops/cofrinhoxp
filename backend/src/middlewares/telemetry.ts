import type { RequestHandler } from 'express';
import { TelemetryService } from '../services/TelemetryService';

const telemetria = new TelemetryService();
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** Registra cada requisição da API (rota normalizada, status e duração) para as métricas DORA. */
export const telemetryMiddleware: RequestHandler = (req, res, next) => {
  const inicio = process.hrtime.bigint();

  res.on('finish', () => {
    const caminho = req.originalUrl.split('?')[0];
    if (caminho.startsWith('/api/metrics')) return;
    telemetria.registrarSemFalhar({
      tipo: 'HTTP_REQUEST',
      userId: req.user?.id ?? null,
      rota: caminho.replace(UUID, ':id').slice(0, 200),
      metodo: req.method,
      statusCode: res.statusCode,
      duracaoMs: Number((process.hrtime.bigint() - inicio) / 1_000_000n),
    });
  });

  next();
};
