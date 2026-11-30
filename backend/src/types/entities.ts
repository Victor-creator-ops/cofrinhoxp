export type Role = 'USER' | 'ADMIN';

export interface UserRow {
  id: string;
  nome: string;
  email: string;
  senhaHash: string;
  role: Role;
  xp: number;
  nivel: number;
  streakDias: number;
  badges: string[];
  ultimoAporteEm: string | null;
  createdAt: Date;
}

export interface CaixinhaRow {
  id: string;
  ownerId: string;
  titulo: string;
  categoria: string;
  valorAlvo: number;
  valorAtual: number;
  prioridadePeso: number;
  aporteMinimoMensal: number;
  aporteMaximoMensal: number;
  createdAt: Date;
}

export interface DepositoRow {
  id: string;
  caixinhaId: string;
  userId: string;
  valor: number;
  xpGanho: number;
  criadoEm: Date;
}

export interface DepositoRecente {
  caixinhaId: string;
  valor: number;
  xpGanho: number;
  criadoEm: Date;
  total: number;
}

export interface OtimizacaoLogRow {
  id: string;
  userId: string;
  strategy: 'SIMPLEX' | 'PROPORTIONAL';
  orcamentoDisponivel: number;
  resultadoZ: number;
  alocacao: Array<{ caixinhaId: string; titulo: string; valorSugerido: number }>;
  aplicadoEm: Date | null;
  criadoEm: Date;
}

export interface RankingRow {
  posicao: number;
  userId: string;
  nome: string;
  nivel: number;
  xp: number;
  streakDias: number;
  totalCaixinhas: number;
  patrimonioAcumulado: number;
  percentualMedioMetas: number;
}
