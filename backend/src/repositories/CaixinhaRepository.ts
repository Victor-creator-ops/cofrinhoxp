import { query } from '../config/database';
import type { Caixinha } from '../types/domain';
import type { CaixinhaRow, DepositoRecente, DepositoRow } from '../types/entities';

export interface CriarCaixinhaDTO {
  ownerId: string;
  titulo: string;
  categoria: string;
  valorAlvo: number;
  prioridadePeso: number;
  aporteMinimoMensal: number;
  aporteMaximoMensal: number;
}

const COLUNAS = `
  id, owner_id AS "ownerId", titulo, categoria,
  valor_alvo AS "valorAlvo", valor_atual AS "valorAtual",
  prioridade_peso AS "prioridadePeso",
  aporte_minimo_mensal AS "aporteMinimoMensal",
  aporte_maximo_mensal AS "aporteMaximoMensal",
  created_at AS "createdAt"`;

/** Todas as buscas são escopadas pelo dono (owner_id) e 100% parametrizadas. */
export class CaixinhaRepository {
  async create(data: CriarCaixinhaDTO): Promise<CaixinhaRow> {
    const [row] = await query<CaixinhaRow>(
      `INSERT INTO caixinhas
         (owner_id, titulo, categoria, valor_alvo, prioridade_peso, aporte_minimo_mensal, aporte_maximo_mensal)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUNAS}`,
      [
        data.ownerId,
        data.titulo,
        data.categoria,
        data.valorAlvo,
        data.prioridadePeso,
        data.aporteMinimoMensal,
        data.aporteMaximoMensal,
      ],
    );
    return row;
  }

  async findByOwner(ownerId: string): Promise<CaixinhaRow[]> {
    return query<CaixinhaRow>(
      `SELECT ${COLUNAS} FROM caixinhas WHERE owner_id = $1 ORDER BY prioridade_peso DESC, created_at ASC, id ASC`,
      [ownerId],
    );
  }

  async findByIdAndOwner(id: string, ownerId: string): Promise<CaixinhaRow | null> {
    const [row] = await query<CaixinhaRow>(`SELECT ${COLUNAS} FROM caixinhas WHERE id = $1 AND owner_id = $2`, [
      id,
      ownerId,
    ]);
    return row ?? null;
  }

  async deleteByIdAndOwner(id: string, ownerId: string): Promise<boolean> {
    const linhas = await query<{ id: string }>('DELETE FROM caixinhas WHERE id = $1 AND owner_id = $2 RETURNING id', [
      id,
      ownerId,
    ]);
    return linhas.length > 0;
  }

  async deleteByOwner(ownerId: string): Promise<void> {
    await query('DELETE FROM caixinhas WHERE owner_id = $1', [ownerId]);
  }

  /**
   * Executa a stored procedure: valida, calcula o XP e insere o depósito
   * (a trigger atualiza saldo, XP, nível, streak, badges e auditoria).
   * Devolve o depósito efetivamente gravado (o valor pode ser limitado ao que falta para a meta).
   */
  async registrarDeposito(userId: string, caixinhaId: string, valor: number): Promise<DepositoRow> {
    const [chamada] = await query<{ p_deposito_id: string }>(
      'CALL sp_registrar_deposito($1::uuid, $2::uuid, $3::numeric)',
      [userId, caixinhaId, valor],
    );
    const [deposito] = await query<DepositoRow>(
      `SELECT id, caixinha_id AS "caixinhaId", user_id AS "userId", valor, xp_ganho AS "xpGanho", criado_em AS "criadoEm"
         FROM depositos WHERE id = $1`,
      [chamada.p_deposito_id],
    );
    return deposito;
  }

  /** Últimos N depósitos e o total de cada caixinha, em uma única query (window functions). */
  async findDepositosRecentes(caixinhaIds: string[], limite = 5): Promise<DepositoRecente[]> {
    if (caixinhaIds.length === 0) return [];
    return query<DepositoRecente>(
      `SELECT "caixinhaId", valor, "xpGanho", "criadoEm", total
         FROM (
           SELECT d.caixinha_id AS "caixinhaId", d.valor, d.xp_ganho AS "xpGanho", d.criado_em AS "criadoEm",
                  ROW_NUMBER() OVER (PARTITION BY d.caixinha_id ORDER BY d.criado_em DESC, d.id) AS rn,
                  COUNT(*) OVER (PARTITION BY d.caixinha_id) AS total
             FROM depositos d
            WHERE d.caixinha_id = ANY($1::uuid[])
         ) t
        WHERE rn <= $2
        ORDER BY "criadoEm" DESC`,
      [caixinhaIds, limite],
    );
  }

  toDomain(row: CaixinhaRow): Caixinha {
    return {
      id: row.id,
      titulo: row.titulo,
      categoria: row.categoria,
      valorAlvo: row.valorAlvo,
      valorAtual: row.valorAtual,
      prioridadePeso: row.prioridadePeso,
      aporteMinimoMensal: row.aporteMinimoMensal,
      aporteMaximoMensal: row.aporteMaximoMensal,
    };
  }
}
