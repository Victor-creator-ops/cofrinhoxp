import type { Caixinha } from '../types/domain';
import { round2 } from '../utils/money';

export interface Limites {
  caixinha: Caixinha;
  /** Limite inferior efetivo: min(aporteMinimoMensal, hi). */
  lo: number;
  /** Limite superior efetivo: min(aporteMaximoMensal, valorAlvo - valorAtual). */
  hi: number;
}

/**
 * Calcula os limites de aporte de cada caixinha ativa.
 * Caixinhas já concluídas (valorAlvo - valorAtual <= 0) ficam fora do problema.
 * Se o que falta para a meta é menor que o aporte mínimo, o mínimo é reduzido ao que falta.
 */
export function calcularLimites(caixinhas: Caixinha[]): Limites[] {
  const limites: Limites[] = [];
  for (const caixinha of caixinhas) {
    const restante = round2(caixinha.valorAlvo - caixinha.valorAtual);
    if (restante <= 0) continue;
    const hi = Math.min(caixinha.aporteMaximoMensal, restante);
    if (hi <= 0) continue;
    const lo = Math.min(caixinha.aporteMinimoMensal, hi);
    limites.push({ caixinha, lo, hi });
  }
  return limites;
}
