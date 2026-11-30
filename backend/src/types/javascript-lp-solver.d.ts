declare module 'javascript-lp-solver' {
  export interface LPConstraint {
    min?: number;
    max?: number;
    equal?: number;
  }

  export interface LPModel {
    optimize: string;
    opType: 'max' | 'min';
    constraints: Record<string, LPConstraint>;
    variables: Record<string, Record<string, number>>;
    ints?: Record<string, 1>;
  }

  export interface LPResult {
    feasible: boolean;
    result: number;
    bounded?: boolean;
    isIntegral?: boolean;
    [variavel: string]: number | boolean | undefined;
  }

  const solver: {
    Solve(model: LPModel): LPResult;
  };

  export default solver;
}
