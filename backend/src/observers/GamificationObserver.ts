import type { UserRepository } from '../repositories/UserRepository';
import type { EventBus, OtimizacaoAplicadaPayload } from './EventBus';

/**
 * Reage a eventos de domínio com efeitos de gamificação que não pertencem a um depósito.
 * (XP, nível, streak e badges de cada depósito são aplicados no banco pela trigger trg_apos_deposito.)
 */
export class GamificationObserver {
  constructor(private readonly users: UserRepository) {}

  register(bus: EventBus): void {
    bus.on('OTIMIZACAO_APLICADA', (payload) => this.onOtimizacaoAplicada(payload));
  }

  /** Bônus de XP por aplicar a otimização de uma vez; o nível é recalculado por fn_calcular_nivel_xp. */
  private async onOtimizacaoAplicada(payload: OtimizacaoAplicadaPayload): Promise<void> {
    await this.users.adicionarXp(payload.userId, payload.xpBonus);
  }
}
