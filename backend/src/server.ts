import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { registerObservers } from './observers';
import { TelemetryService } from './services/TelemetryService';

async function main(): Promise<void> {
  await connectDatabase();
  registerObservers();

  if (await new TelemetryService().registrarDeployDaRelease()) {
    console.log(`[telemetria] deploy registrado (release ${env.RELEASE.versao}, sha ${env.RELEASE.sha}).`);
  }

  // 0.0.0.0 permite que o celular acesse a API pelo IP local da máquina.
  const server = createApp().listen(env.PORT, '0.0.0.0', () => {
    console.log(`[api] CofrinhoXP rodando em http://0.0.0.0:${env.PORT}/api`);
  });

  const encerrar = () => {
    server.close(() => {
      void disconnectDatabase().finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', encerrar);
  process.on('SIGINT', encerrar);
}

main().catch((error) => {
  console.error('[api] falha ao iniciar:', error);
  process.exit(1);
});
