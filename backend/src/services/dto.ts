import type { CaixinhaRow, DepositoRecente, UserRow } from '../types/entities';
import { XP_POR_NIVEL, streakEfetivo } from '../utils/gamification';

export function toUsuarioDTO(user: UserRow) {
  return { id: user.id, nome: user.nome, email: user.email, role: user.role };
}

export function toGamificacaoDTO(user: UserRow) {
  const xpNoNivel = user.xp % XP_POR_NIVEL;
  return {
    xp: user.xp,
    nivel: user.nivel,
    streakDias: streakEfetivo(user.streakDias, user.ultimoAporteEm, new Date()),
    badges: [...user.badges],
    xpNoNivel,
    xpParaProximoNivel: XP_POR_NIVEL,
    progressoNivel: xpNoNivel / XP_POR_NIVEL,
  };
}

export type GamificacaoDTO = ReturnType<typeof toGamificacaoDTO>;

export function toCaixinhaDTO(row: CaixinhaRow, recentes: DepositoRecente[] = []) {
  return {
    id: row.id,
    titulo: row.titulo,
    categoria: row.categoria,
    valorAlvo: row.valorAlvo,
    valorAtual: row.valorAtual,
    prioridadePeso: row.prioridadePeso,
    aporteMinimoMensal: row.aporteMinimoMensal,
    aporteMaximoMensal: row.aporteMaximoMensal,
    progresso: Math.min(1, row.valorAtual / row.valorAlvo),
    concluida: row.valorAtual >= row.valorAlvo,
    totalDepositos: recentes[0]?.total ?? 0,
    ultimosDepositos: recentes.map((d) => ({ valor: d.valor, data: d.criadoEm.toISOString(), xpGanho: d.xpGanho })),
  };
}
