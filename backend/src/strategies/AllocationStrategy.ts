import type { AllocationResult, Caixinha, StrategyName } from '../types/domain';

/** Strategy Pattern: cada algoritmo de alocação implementa esta interface. */
export interface AllocationStrategy {
  readonly name: StrategyName;
  calculate(budget: number, caixinhas: Caixinha[]): AllocationResult;
}
