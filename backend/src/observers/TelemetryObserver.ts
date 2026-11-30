import type { TelemetryService } from '../services/TelemetryService';
import type { DepositoRealizadoPayload, EventBus, OtimizacaoAplicadaPayload } from './EventBus';

/** Registra eventos de produto na tabela telemetry_events. */
export class TelemetryObserver {
  constructor(private readonly telemetria: TelemetryService) {}

  register(bus: EventBus): void {
    bus.on('DEPOSITO_REALIZADO', (payload) => this.onDeposito(payload));
    bus.on('OTIMIZACAO_APLICADA', (payload) => this.onOtimizacaoAplicada(payload));
  }

  private onDeposito(payload: DepositoRealizadoPayload): void {
    this.telemetria.registrarSemFalhar({
      tipo: 'DEPOSITO',
      userId: payload.userId,
      valor: payload.valor,
      metadata: { caixinhaId: payload.caixinhaId, xpGanho: payload.xpGanho, metaConcluida: payload.metaConcluida },
    });
  }

  private onOtimizacaoAplicada(payload: OtimizacaoAplicadaPayload): void {
    this.telemetria.registrarSemFalhar({
      tipo: 'OTIMIZACAO_APLICADA',
      userId: payload.userId,
      metadata: { logId: payload.logId, xpBonus: payload.xpBonus },
    });
  }
}
