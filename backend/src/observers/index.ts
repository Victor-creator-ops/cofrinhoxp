import { UserRepository } from '../repositories/UserRepository';
import { TelemetryService } from '../services/TelemetryService';
import { eventBus } from './EventBus';
import { GamificationObserver } from './GamificationObserver';
import { TelemetryObserver } from './TelemetryObserver';

let registrado = false;

/** Registra os observers no barramento global (idempotente). */
export function registerObservers(): void {
  if (registrado) return;
  new GamificationObserver(new UserRepository()).register(eventBus);
  new TelemetryObserver(new TelemetryService()).register(eventBus);
  registrado = true;
}

export { eventBus } from './EventBus';
