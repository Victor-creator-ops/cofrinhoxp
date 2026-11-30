import { query } from '../config/database';
import type { Role, UserRow } from '../types/entities';

export interface CriarUsuarioDTO {
  nome: string;
  email: string;
  senhaHash: string;
  role?: Role;
}

const COLUNAS = `
  id, nome, email, senha_hash AS "senhaHash", role, xp, nivel,
  streak_dias AS "streakDias", badges, ultimo_aporte_em AS "ultimoAporteEm",
  created_at AS "createdAt"`;

/** Todas as queries usam parâmetros posicionais ($1, $2, ...): nenhuma concatenação de entrada. */
export class UserRepository {
  async create(data: CriarUsuarioDTO): Promise<UserRow> {
    const [user] = await query<UserRow>(
      `INSERT INTO users (nome, email, senha_hash, role)
       VALUES ($1, $2, $3, COALESCE($4, 'USER'))
       RETURNING ${COLUNAS}`,
      [data.nome, data.email.toLowerCase(), data.senhaHash, data.role ?? null],
    );
    return user;
  }

  async findByEmail(email: string): Promise<UserRow | null> {
    const [user] = await query<UserRow>(`SELECT ${COLUNAS} FROM users WHERE email = $1`, [
      String(email).toLowerCase(),
    ]);
    return user ?? null;
  }

  async findById(id: string): Promise<UserRow | null> {
    const [user] = await query<UserRow>(`SELECT ${COLUNAS} FROM users WHERE id = $1`, [id]);
    return user ?? null;
  }

  /** Soma XP e recalcula o nível no banco com fn_calcular_nivel_xp. */
  async adicionarXp(id: string, xp: number): Promise<UserRow | null> {
    const [user] = await query<UserRow>(
      `UPDATE users
          SET xp = xp + $2,
              nivel = fn_calcular_nivel_xp(xp + $2)
        WHERE id = $1
        RETURNING ${COLUNAS}`,
      [id, xp],
    );
    return user ?? null;
  }

  async deleteById(id: string): Promise<void> {
    await query('DELETE FROM users WHERE id = $1', [id]);
  }
}
