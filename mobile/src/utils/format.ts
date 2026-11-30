export const formatBRL = (valor: number): string =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Converte "1.234,56" ou "1234.56" em número. Retorna NaN se inválido. */
export function parseMoney(texto: string): number {
  const limpo = texto.trim().replace(/\s/g, '').replace('R$', '');
  if (!limpo) return NaN;
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  return /^\d+(\.\d+)?$/.test(normalizado) ? Number(normalizado) : NaN;
}

export const BADGE_LABELS: Record<string, string> = {
  PRIMEIRO_APORTE: 'Primeiro Aporte',
  META_CONCLUIDA: 'Meta Concluída',
};

export const labelBadge = (badge: string): string => BADGE_LABELS[badge] ?? badge;

export function labelPrioridade(peso: number): string {
  if (peso >= 1.75) return 'Alta';
  if (peso >= 1.25) return 'Média';
  return 'Baixa';
}
