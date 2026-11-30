import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from './config/database';
import { CaixinhaRepository } from './repositories/CaixinhaRepository';
import { TelemetryRepository } from './repositories/TelemetryRepository';
import { UserRepository } from './repositories/UserRepository';

const DEMO_EMAIL = 'victor@fatec.br';
const DEMO_SENHA = 'Senha@123';

const diasAtras = (dias: number, horas = 0): Date => new Date(Date.now() - (dias * 24 + horas) * 3_600_000);

async function main(): Promise<void> {
  await connectDatabase();

  const users = new UserRepository();
  const caixinhas = new CaixinhaRepository();
  const telemetria = new TelemetryRepository();

  // Recria o usuário demo (ON DELETE CASCADE remove caixinhas, depósitos e otimizações).
  const existente = await users.findByEmail(DEMO_EMAIL);
  if (existente) await users.deleteById(existente.id);

  const user = await users.create({
    nome: 'Victor',
    email: DEMO_EMAIL,
    senhaHash: await bcrypt.hash(DEMO_SENHA, 10),
  });

  const modelos = [
    { titulo: 'Reserva de Emergência', categoria: 'Segurança', valorAlvo: 10000, saldo: 2500, peso: 2.0, min: 300, max: 1500 },
    { titulo: 'Notebook Dev', categoria: 'Tecnologia', valorAlvo: 6000, saldo: 1200, peso: 1.5, min: 200, max: 1000 },
    { titulo: 'Viagem Férias', categoria: 'Lazer', valorAlvo: 4000, saldo: 800, peso: 1.0, min: 100, max: 800 },
  ];

  for (const m of modelos) {
    const caixinha = await caixinhas.create({
      ownerId: user.id,
      titulo: m.titulo,
      categoria: m.categoria,
      valorAlvo: m.valorAlvo,
      prioridadePeso: m.peso,
      aporteMinimoMensal: m.min,
      aporteMaximoMensal: m.max,
    });
    // Depósitos iniciais passam pela stored procedure (a trigger atualiza o saldo e a gamificação).
    await caixinhas.registrarDeposito(user.id, caixinha.id, m.saldo / 2);
    await caixinhas.registrarDeposito(user.id, caixinha.id, m.saldo / 2);
  }

  // Telemetria simulada para a demonstração das métricas DORA (marcada com simulado=true).
  await telemetria.deleteSimulados();
  const deploys = [
    { dias: 24, sucesso: true, lead: 5 * 3600 },
    { dias: 17, sucesso: true, lead: 3 * 3600 },
    { dias: 11, sucesso: false, lead: 4 * 3600 },
    { dias: 6, sucesso: true, lead: 2 * 3600 },
    { dias: 2, sucesso: true, lead: 90 * 60 },
  ];
  for (const d of deploys) {
    await telemetria.registrar({
      tipo: 'DEPLOY',
      criadoEm: diasAtras(d.dias),
      metadata: { simulado: true, sucesso: d.sucesso, leadTimeSeconds: d.lead, versao: '1.0.0' },
    });
  }
  await telemetria.registrar({ tipo: 'INCIDENTE_ABERTO', criadoEm: diasAtras(11, -1), metadata: { simulado: true, incidentId: 'seed-1' } });
  await telemetria.registrar({
    tipo: 'INCIDENTE_RESOLVIDO',
    criadoEm: new Date(diasAtras(11, -1).getTime() + 18 * 60_000),
    metadata: { simulado: true, incidentId: 'seed-1' },
  });

  console.log('[seed] Usuário demo criado.');
  console.log(`[seed]   e-mail: ${DEMO_EMAIL}`);
  console.log(`[seed]   senha:  ${DEMO_SENHA}`);
  console.log('[seed] Caixinhas: Reserva de Emergência, Notebook Dev, Viagem Férias (com depósitos iniciais).');
  console.log('[seed] Telemetria simulada de deploys/incidente registrada para /api/metrics/devops.');
  await disconnectDatabase();
}

main().catch(async (error) => {
  console.error('[seed] falha:', error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
