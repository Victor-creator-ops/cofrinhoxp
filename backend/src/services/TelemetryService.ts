import { env } from '../config/env';
import { TelemetryEventoDTO, TelemetryRepository } from '../repositories/TelemetryRepository';

export class TelemetryService {
  constructor(private readonly repo = new TelemetryRepository()) {}

  /** Grava o evento sem nunca derrubar a requisição que o originou. */
  registrarSemFalhar(evento: TelemetryEventoDTO): void {
    this.repo.registrar(evento).catch((error: unknown) => {
      if (env.NODE_ENV !== 'test') console.warn('[telemetria] falha ao registrar evento:', (error as Error).message);
    });
  }

  /**
   * Registra a release em execução como um deploy (uma vez por SHA).
   * O lead time é a diferença entre o momento do deploy e o commit (variáveis de build/release).
   */
  async registrarDeployDaRelease(): Promise<boolean> {
    const { sha, commitEm, deployEm, versao } = env.RELEASE;
    if (!sha) return false;

    const leadTimeSeconds = commitEm
      ? Math.max(0, Math.round((Date.parse(deployEm) - Date.parse(commitEm)) / 1000))
      : null;

    return this.repo.registrarDeploySeNovo(sha, {
      versao,
      commitEm,
      deployEm,
      leadTimeSeconds,
      sucesso: true,
    });
  }
}
