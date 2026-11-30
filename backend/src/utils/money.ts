export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** Trunca para centavos (com tolerância a ruído de ponto flutuante do solver). */
export const floorCents = (n: number): number => Math.floor(n * 100 + 1e-6) / 100;

export const formatBRL = (n: number): string =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const sum = (values: number[]): number => values.reduce((acc, v) => acc + v, 0);
