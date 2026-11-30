/** Observer Pattern: barramento de eventos de domínio, tipado e com handlers assíncronos. */
export interface DepositoRealizadoPayload {
  userId: string;
  caixinhaId: string;
  valor: number;
  xpGanho: number;
  metaConcluida: boolean;
}

export interface OtimizacaoAplicadaPayload {
  userId: string;
  logId: string;
  xpBonus: number;
}

export interface DomainEvents {
  DEPOSITO_REALIZADO: DepositoRealizadoPayload;
  OTIMIZACAO_APLICADA: OtimizacaoAplicadaPayload;
}

export type EventName = keyof DomainEvents;
export type EventHandler<K extends EventName> = (payload: DomainEvents[K]) => void | Promise<void>;

export class EventBus {
  private readonly handlers = new Map<EventName, Array<EventHandler<EventName>>>();

  on<K extends EventName>(event: K, handler: EventHandler<K>): void {
    const lista = this.handlers.get(event) ?? [];
    lista.push(handler as EventHandler<EventName>);
    this.handlers.set(event, lista);
  }

  /** Dispara o evento e aguarda todos os observers (para a resposta HTTP já refletir o novo estado). */
  async emit<K extends EventName>(event: K, payload: DomainEvents[K]): Promise<void> {
    const lista = this.handlers.get(event) ?? [];
    for (const handler of lista) {
      await (handler as EventHandler<K>)(payload);
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}

export const eventBus = new EventBus();
