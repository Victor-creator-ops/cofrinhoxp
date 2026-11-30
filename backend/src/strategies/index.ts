import type { StrategyName } from '../types/domain';
import type { AllocationStrategy } from './AllocationStrategy';
import { ProportionalAllocationStrategy } from './ProportionalAllocationStrategy';
import { SimplexAllocationStrategy } from './SimplexAllocationStrategy';

const strategies: Record<StrategyName, AllocationStrategy> = {
  SIMPLEX: new SimplexAllocationStrategy(),
  PROPORTIONAL: new ProportionalAllocationStrategy(),
};

export function getStrategy(name: StrategyName): AllocationStrategy {
  return strategies[name];
}

export type { AllocationStrategy } from './AllocationStrategy';
export { SimplexAllocationStrategy, OrcamentoInsuficienteError } from './SimplexAllocationStrategy';
export { ProportionalAllocationStrategy } from './ProportionalAllocationStrategy';
