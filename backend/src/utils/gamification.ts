/**
 * Regras de gamificação.
 * O XP por depósito, o nível, o streak e as badges são aplicados no banco
 * (sp_registrar_deposito + trg_apos_deposito + fn_calcular_nivel_xp).
 * Aqui ficam apenas as constantes compartilhadas e o streak exibido.
 */
export const XP_BONUS_OTIMIZACAO = 50;
export const XP_POR_NIVEL = 200;

export const BADGES = {
  PRIMEIRO_APORTE: 'PRIMEIRO_APORTE',
  META_CONCLUIDA: 'META_CONCLUIDA',
} as const;

const TIMEZONE = 'America/Sao_Paulo';

/** Dia (YYYY-MM-DD) no fuso de São Paulo. */
function chaveDia(data: Date): string {
  return data.toLocaleDateString('en-CA', { timeZone: TIMEZONE });
}

function diferencaEmDias(deChave: string, ate: Date): number {
  const a = Date.parse(`${deChave}T00:00:00Z`);
  const b = Date.parse(`${chaveDia(ate)}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Streak exibido: se passou mais de 1 dia sem aportar, a sequência foi quebrada. */
export function streakEfetivo(streakAtual: number, ultimoAporteEm: string | null, agora: Date): number {
  if (!ultimoAporteEm) return 0;
  return diferencaEmDias(ultimoAporteEm.slice(0, 10), agora) <= 1 ? streakAtual : 0;
}
