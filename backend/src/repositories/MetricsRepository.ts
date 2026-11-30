import { query } from '../config/database';

const JANELA = `NOW() - ($1::int * INTERVAL '1 day')`;

export interface DeploysAgg {
  total: number;
  falhos: number;
  simulados: number;
  leadMedioSegundos: number | null;
}
export interface HttpAgg {
  total: number;
  erros5xx: number;
}
export interface IncidentesAgg {
  resolvidos: number;
  simulados: number;
  mttrSegundos: number | null;
}
export interface AtivacaoAgg {
  totalCaixinhas: number;
  caixinhasAtivadas: number;
  totalUsuarios: number;
  usuariosComCaixinha: number;
}
export interface TpvAgg {
  tpvJanela: number;
  aportesJanela: number;
  tpvTotal: number;
  aportesTotal: number;
}
export interface RetencaoAgg {
  usuariosComAporte: number;
  ativos7d: number;
  streakMedio: number;
}
export interface OtimizadorAgg {
  usuarios: number;
  usuariosOtimizador: number;
  totalOtimizacoes: number;
  simplex: number;
  aplicadas: number;
}

/** Consultas agregadas (todas parametrizadas) para o endpoint de métricas. */
export class MetricsRepository {
  async deploys(dias: number): Promise<DeploysAgg> {
    const [row] = await query<DeploysAgg>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE metadata->>'sucesso' = 'false')::int AS falhos,
              COUNT(*) FILTER (WHERE metadata->>'simulado' = 'true')::int AS simulados,
              AVG((metadata->>'leadTimeSeconds')::numeric)
                FILTER (WHERE metadata->>'sucesso' IS DISTINCT FROM 'false'
                          AND metadata->>'leadTimeSeconds' IS NOT NULL)::float8 AS "leadMedioSegundos"
         FROM telemetry_events
        WHERE tipo = 'DEPLOY' AND criado_em >= ${JANELA}`,
      [dias],
    );
    return row;
  }

  async http(dias: number): Promise<HttpAgg> {
    const [row] = await query<HttpAgg>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status_code >= 500)::int AS "erros5xx"
         FROM telemetry_events
        WHERE tipo = 'HTTP_REQUEST' AND criado_em >= ${JANELA}`,
      [dias],
    );
    return row;
  }

  async incidentes(dias: number): Promise<IncidentesAgg> {
    const [row] = await query<IncidentesAgg>(
      `SELECT COUNT(*)::int AS resolvidos,
              COUNT(*) FILTER (WHERE a.metadata->>'simulado' = 'true')::int AS simulados,
              AVG(EXTRACT(EPOCH FROM (r.criado_em - a.criado_em)))::float8 AS "mttrSegundos"
         FROM telemetry_events a
         JOIN telemetry_events r
           ON r.tipo = 'INCIDENTE_RESOLVIDO'
          AND r.metadata->>'incidentId' = a.metadata->>'incidentId'
        WHERE a.tipo = 'INCIDENTE_ABERTO' AND a.criado_em >= ${JANELA}`,
      [dias],
    );
    return row;
  }

  async ativacao(): Promise<AtivacaoAgg> {
    const [row] = await query<AtivacaoAgg>(
      `SELECT (SELECT COUNT(*) FROM caixinhas)::int AS "totalCaixinhas",
              (SELECT COUNT(*) FROM caixinhas c
                WHERE EXISTS (SELECT 1 FROM depositos d WHERE d.caixinha_id = c.id))::int AS "caixinhasAtivadas",
              (SELECT COUNT(*) FROM users)::int AS "totalUsuarios",
              (SELECT COUNT(DISTINCT owner_id) FROM caixinhas)::int AS "usuariosComCaixinha"`,
    );
    return row;
  }

  async tpv(dias: number): Promise<TpvAgg> {
    const [row] = await query<TpvAgg>(
      `SELECT COALESCE(SUM(valor) FILTER (WHERE criado_em >= ${JANELA}), 0) AS "tpvJanela",
              (COUNT(*) FILTER (WHERE criado_em >= ${JANELA}))::int AS "aportesJanela",
              COALESCE(SUM(valor), 0) AS "tpvTotal",
              COUNT(*)::int AS "aportesTotal"
         FROM depositos`,
      [dias],
    );
    return row;
  }

  async retencao(): Promise<RetencaoAgg> {
    const [row] = await query<RetencaoAgg>(
      `SELECT COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM depositos d WHERE d.user_id = u.id))::int AS "usuariosComAporte",
              COUNT(*) FILTER (WHERE EXISTS (
                SELECT 1 FROM depositos d WHERE d.user_id = u.id AND d.criado_em >= NOW() - INTERVAL '7 days'
              ))::int AS "ativos7d",
              COALESCE(AVG(CASE
                WHEN u.ultimo_aporte_em >= (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - 1 THEN u.streak_dias
                ELSE 0 END), 0)::float8 AS "streakMedio"
         FROM users u`,
    );
    return row;
  }

  async otimizador(): Promise<OtimizadorAgg> {
    const [row] = await query<OtimizadorAgg>(
      `SELECT (SELECT COUNT(*) FROM users)::int AS usuarios,
              (SELECT COUNT(DISTINCT user_id) FROM otimizacoes_log)::int AS "usuariosOtimizador",
              (SELECT COUNT(*) FROM otimizacoes_log)::int AS "totalOtimizacoes",
              (SELECT COUNT(*) FROM otimizacoes_log WHERE strategy = 'SIMPLEX')::int AS simplex,
              (SELECT COUNT(*) FROM otimizacoes_log WHERE aplicado_em IS NOT NULL)::int AS aplicadas`,
    );
    return row;
  }
}
