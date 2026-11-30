/** Representação "pura" de uma caixinha, usada pelas strategies (independente do banco de dados). */
export interface Caixinha {
  id: string;
  titulo: string;
  categoria: string;
  valorAlvo: number;
  valorAtual: number;
  prioridadePeso: number;
  aporteMinimoMensal: number;
  aporteMaximoMensal: number;
}

export interface AlocacaoItem {
  caixinhaId: string;
  titulo: string;
  valorSugerido: number;
}

export interface AllocationResult {
  resultadoZ: number;
  alocacao: AlocacaoItem[];
}

export type StrategyName = 'SIMPLEX' | 'PROPORTIONAL';
