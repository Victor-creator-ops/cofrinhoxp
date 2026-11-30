import type { AllocationResult, AlocacaoItem, Caixinha } from '../types/domain';
import { floorCents, round2, sum } from '../utils/money';
import type { AllocationStrategy } from './AllocationStrategy';
import { calcularLimites } from './limites';

const EPS = 1e-9;

/**
 * Fallback: divide o orçamento proporcionalmente ao prioridadePeso.
 * Respeita o teto de cada caixinha (aporte máximo e o que falta para a meta),
 * redistribuindo o excedente entre as demais (water-filling). Não impõe mínimos.
 */
export class ProportionalAllocationStrategy implements AllocationStrategy {
  readonly name = 'PROPORTIONAL' as const;

  calculate(budget: number, caixinhas: Caixinha[]): AllocationResult {
    const limites = calcularLimites(caixinhas);
    if (limites.length === 0) return { resultadoZ: 0, alocacao: [] };

    const valores = new Map<string, number>();
    let livres = [...limites];
    let sobra = budget;

    while (livres.length > 0 && sobra > EPS) {
      const somaPesos = sum(livres.map((l) => l.caixinha.prioridadePeso));
      const saturadas = livres.filter((l) => (sobra * l.caixinha.prioridadePeso) / somaPesos > l.hi);

      if (saturadas.length === 0) {
        for (const l of livres) {
          valores.set(l.caixinha.id, (sobra * l.caixinha.prioridadePeso) / somaPesos);
        }
        break;
      }

      for (const l of saturadas) {
        valores.set(l.caixinha.id, l.hi);
        sobra -= l.hi;
      }
      livres = livres.filter((l) => !saturadas.includes(l));
    }

    const alocacao: AlocacaoItem[] = limites.map(({ caixinha, hi }) => ({
      caixinhaId: caixinha.id,
      titulo: caixinha.titulo,
      valorSugerido: Math.min(hi, floorCents(valores.get(caixinha.id) ?? 0)),
    }));

    const resultadoZ = round2(
      alocacao.reduce((acc, item, i) => acc + limites[i].caixinha.prioridadePeso * item.valorSugerido, 0),
    );

    return { resultadoZ, alocacao };
  }
}
