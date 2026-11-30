/**
 * Registra eventos operacionais (usados nas métricas DORA) a partir da esteira de deploy ou de um operador.
 *
 *   npm run telemetry:event -- deploy --sha abc123 --commit 2026-11-30T10:00:00Z [--falhou]
 *   npm run telemetry:event -- incidente-abrir --id inc-42
 *   npm run telemetry:event -- incidente-resolver --id inc-42
 */
import { disconnectDatabase } from '../config/database';
import { TelemetryRepository } from '../repositories/TelemetryRepository';

function argumento(nome: string): string | undefined {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const comando = process.argv[2];
  const repo = new TelemetryRepository();

  if (comando === 'deploy') {
    const sha = argumento('sha');
    if (!sha) throw new Error('Informe --sha.');
    const commit = argumento('commit');
    const agora = new Date();
    const leadTimeSeconds = commit ? Math.max(0, Math.round((agora.getTime() - Date.parse(commit)) / 1000)) : null;
    await repo.registrar({
      tipo: 'DEPLOY',
      metadata: {
        sha,
        commitEm: commit ?? null,
        deployEm: agora.toISOString(),
        leadTimeSeconds,
        sucesso: !process.argv.includes('--falhou'),
        versao: argumento('versao') ?? null,
      },
    });
  } else if (comando === 'incidente-abrir' || comando === 'incidente-resolver') {
    const id = argumento('id');
    if (!id) throw new Error('Informe --id.');
    await repo.registrar({
      tipo: comando === 'incidente-abrir' ? 'INCIDENTE_ABERTO' : 'INCIDENTE_RESOLVIDO',
      metadata: { incidentId: id },
    });
  } else {
    throw new Error('Comando inválido. Use: deploy | incidente-abrir | incidente-resolver');
  }

  console.log(`[telemetria] evento "${comando}" registrado.`);
}

main()
  .catch((error: Error) => {
    console.error('[telemetria]', error.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
