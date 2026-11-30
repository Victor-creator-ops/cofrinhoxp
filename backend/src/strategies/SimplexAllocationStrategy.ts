import solver, { LPModel } from 'javascript-lp-solver';
import type { AllocationResult, AlocacaoItem, Caixinha } from '../types/domain';
import { AppError } from '../utils/AppError';
import { floorCents, formatBRL, round2, sum } from '../utils/money';
import type { AllocationStrategy } from './AllocationStrategy';
import { calcularLimites } from './limites';

export class OrcamentoInsuficienteError extends AppError {
  constructor(orcamento: number, somaMinimos: number) {
    super(
      422,
      `O orçamento de ${formatBRL(orcamento)} não cobre os aportes mínimos mensais das caixinhas ` +
        `(${formatBRL(somaMinimos)} no total). Aumente o orçamento ou reduza os aportes mínimos.`,
      { orcamento, somaMinimos },
    );
    this.name = 'OrcamentoInsuficienteError';
  }
}

/**
 * Programação Linear resolvida pelo método Simplex (javascript-lp-solver):
 *
 *   maximizar   Z = Σ prioridadePeso_i · x_i
 *   sujeito a   Σ x_i ≤ orçamento
 *               x_i ≥ aporteMinimoMensal_i
 *               x_i ≤ min(aporteMaximoMensal_i, valorAlvo_i − valorAtual_i)
 *               x_i ≥ 0
 */
export class SimplexAllocationStrategy implements AllocationStrategy {
  readonly name = 'SIMPLEX' as const;

  calculate(budget: number, caixinhas: Caixinha[]): AllocationResult {
    const limites = calcularLimites(caixinhas);
    if (limites.length === 0) return { resultadoZ: 0, alocacao: [] };

    const constraints: LPModel['constraints'] = { orcamento: { max: budget } };
    const variables: LPModel['variables'] = {};

    limites.forEach(({ caixinha, lo, hi }, i) => {
      const limite = `limite${i}`;
      constraints[limite] = { min: lo, max: hi };
      variables[`x${i}`] = { z: caixinha.prioridadePeso, orcamento: 1, [limite]: 1 };
    });

    const resultado = solver.Solve({ optimize: 'z', opType: 'max', constraints, variables });

    if (!resultado.feasible) {
      throw new OrcamentoInsuficienteError(budget, sum(limites.map((l) => l.lo)));
    }

    const alocacao: AlocacaoItem[] = limites.map(({ caixinha, lo, hi }, i) => {
      const bruto = resultado[`x${i}`];
      const valor = typeof bruto === 'number' ? bruto : 0;
      return {
        caixinhaId: caixinha.id,
        titulo: caixinha.titulo,
        valorSugerido: Math.min(hi, Math.max(lo, floorCents(valor))),
      };
    });

    const resultadoZ = round2(
      alocacao.reduce((acc, item, i) => acc + limites[i].caixinha.prioridadePeso * item.valorSugerido, 0),
    );

    return { resultadoZ, alocacao };
  }
}
