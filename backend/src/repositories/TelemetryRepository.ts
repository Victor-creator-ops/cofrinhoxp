import { query } from '../config/database';

export type TelemetryTipo =
  | 'HTTP_REQUEST'
  | 'DEPLOY'
  | 'INCIDENTE_ABERTO'
  | 'INCIDENTE_RESOLVIDO'
  | 'DEPOSITO'
  | 'OTIMIZACAO_APLICADA';

export interface TelemetryEventoDTO {
  tipo: TelemetryTipo;
  userId?: string | null;
  rota?: string | null;
  metodo?: string | null;
  statusCode?: number | null;
  duracaoMs?: number | null;
  valor?: number | null;
  metadata?: Record<string, unknown>;
  criadoEm?: Date;
}

export class TelemetryRepository {
  async registrar(evento: TelemetryEventoDTO): Promise<void> {
    await query(
      `INSERT INTO telemetry_events (tipo, user_id, rota, metodo, status_code, duracao_ms, valor, metadata, criado_em)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, COALESCE($9::timestamp, NOW()))`,
      [
        evento.tipo,
        evento.userId ?? null,
        evento.rota ?? null,
        evento.metodo ?? null,
        evento.statusCode ?? null,
        evento.duracaoMs ?? null,
        evento.valor ?? null,
        JSON.stringify(evento.metadata ?? {}),
        evento.criadoEm ? evento.criadoEm.toISOString() : null,
      ],
    );
  }

  /** Registra o deploy da release atual uma única vez (idempotente por SHA). */
  async registrarDeploySeNovo(sha: string, metadata: Record<string, unknown>): Promise<boolean> {
    const linhas = await query<{ id: number }>(
      `INSERT INTO telemetry_events (tipo, metadata)
       SELECT 'DEPLOY', $2::jsonb
        WHERE NOT EXISTS (
          SELECT 1 FROM telemetry_events WHERE tipo = 'DEPLOY' AND metadata->>'sha' = $1
        )
       RETURNING id`,
      [sha, JSON.stringify({ ...metadata, sha })],
    );
    return linhas.length > 0;
  }

  async deleteSimulados(): Promise<void> {
    await query(`DELETE FROM telemetry_events WHERE metadata->>'simulado' = 'true'`);
  }
}
