export interface Usuario {
  id: string;
  nome: string;
  email: string;
  role: 'USER' | 'ADMIN';
}

export interface Gamificacao {
  xp: number;
  nivel: number;
  streakDias: number;
  badges: string[];
  xpNoNivel: number;
  xpParaProximoNivel: number;
  progressoNivel: number;
}

export interface Resumo {
  totalCaixinhas: number;
  patrimonioTotal: number;
  valorAlvoTotal: number;
  progressoGeral: number;
  metasConcluidas: number;
}

export interface MeResponse {
  usuario: Usuario;
  gamificacao: Gamificacao;
  resumo: Resumo;
}

export interface Caixinha {
  id: string;
  titulo: string;
  categoria: string;
  valorAlvo: number;
  valorAtual: number;
  prioridadePeso: number;
  aporteMinimoMensal: number;
  aporteMaximoMensal: number;
  progresso: number;
  concluida: boolean;
}

export interface AuthResponse {
  token: string;
  usuario: Usuario;
}

export interface DepositoResponse {
  caixinha: Caixinha;
  valorDepositado: number;
  xpGanho: number;
  gamificacao: Gamificacao;
  novasBadges: string[];
  subiuDeNivel: boolean;
}

export interface Sugestao {
  caixinhaId: string;
  titulo: string;
  valorSugerido: number;
}

export interface OtimizacaoResponse {
  logId: string;
  strategy: 'SIMPLEX' | 'PROPORTIONAL';
  orcamentoDisponivel: number;
  resultadoZ: number;
  totalAlocado: number;
  sobra: number;
  sugestoes: Sugestao[];
}

export interface AplicarResponse {
  aplicados: Array<{ caixinhaId: string; titulo: string; valorDepositado: number; xpGanho: number }>;
  xpBonus: number;
  gamificacao: Gamificacao;
  novasBadges: string[];
  subiuDeNivel: boolean;
}

export type RootStackParamList = {
  Login: undefined;
  Dashboard: undefined;
  NovaCaixinha: undefined;
  Otimizador: undefined;
};
