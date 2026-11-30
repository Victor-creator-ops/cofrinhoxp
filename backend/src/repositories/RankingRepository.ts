import { query } from '../config/database';
import type { RankingRow } from '../types/entities';

/** Lê a view vw_ranking_e_progresso_usuarios. */
export class RankingRepository {
  async listar(limite: number): Promise<RankingRow[]> {
    return query<RankingRow>(
      `SELECT ROW_NUMBER() OVER (ORDER BY nivel DESC, xp DESC, nome ASC, user_id ASC)::int AS posicao,
              user_id AS "userId", nome, nivel, xp, streak_dias AS "streakDias",
              total_caixinhas AS "totalCaixinhas",
              patrimonio_acumulado AS "patrimonioAcumulado",
              percentual_medio_metas AS "percentualMedioMetas"
         FROM vw_ranking_e_progresso_usuarios
        ORDER BY posicao
        LIMIT $1`,
      [limite],
    );
  }
}
