import { query } from '../config/database';
import type { OtimizacaoLogRow } from '../types/entities';

export interface CriarLogDTO {
  userId: string;
  strategy: OtimizacaoLogRow['strategy'];
  orcamentoDisponivel: number;
  resultadoZ: number;
  alocacao: OtimizacaoLogRow['alocacao'];
}

const COLUNAS = `
  id, user_id AS "userId", strategy,
  orcamento_disponivel AS "orcamentoDisponivel", resultado_z AS "resultadoZ",
  alocacao_json AS "alocacao", aplicado_em AS "aplicadoEm", criado_em AS "criadoEm"`;

export class OtimizacaoLogRepository {
  async create(data: CriarLogDTO): Promise<OtimizacaoLogRow> {
    const [row] = await query<OtimizacaoLogRow>(
      `INSERT INTO otimizacoes_log (user_id, strategy, orcamento_disponivel, resultado_z, alocacao_json)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING ${COLUNAS}`,
      [data.userId, data.strategy, data.orcamentoDisponivel, data.resultadoZ, JSON.stringify(data.alocacao)],
    );
    return row;
  }

  async findByIdAndUser(id: string, userId: string): Promise<OtimizacaoLogRow | null> {
    const [row] = await query<OtimizacaoLogRow>(
      `SELECT ${COLUNAS} FROM otimizacoes_log WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    return row ?? null;
  }

  /** "Reivindica" o log de forma atômica: só um pedido consegue marcar como aplicado. */
  async marcarAplicado(id: string, userId: string): Promise<OtimizacaoLogRow | null> {
    const [row] = await query<OtimizacaoLogRow>(
      `UPDATE otimizacoes_log SET aplicado_em = NOW()
        WHERE id = $1 AND user_id = $2 AND aplicado_em IS NULL
        RETURNING ${COLUNAS}`,
      [id, userId],
    );
    return row ?? null;
  }

  async desmarcarAplicado(id: string, userId: string): Promise<void> {
    await query('UPDATE otimizacoes_log SET aplicado_em = NULL WHERE id = $1 AND user_id = $2', [id, userId]);
  }

  async deleteByUser(userId: string): Promise<void> {
    await query('DELETE FROM otimizacoes_log WHERE user_id = $1', [userId]);
  }
}
