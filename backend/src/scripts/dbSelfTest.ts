/**
 * Teste do schema SQL contra um PostgreSQL real (DATABASE_URL): `npm run test:db`.
 * Cobre função, trigger, stored procedure, view e idempotência do script.
 */
import assert from 'node:assert/strict';
import { disconnectDatabase, initSchema, query } from '../config/database';
import { CaixinhaRepository } from '../repositories/CaixinhaRepository';
import { UserRepository } from '../repositories/UserRepository';

async function esperarErro(codigo: string, fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    assert.equal((error as { code?: string }).code, codigo);
    return;
  }
  assert.fail(`Era esperado o erro ${codigo}`);
}

async function main(): Promise<void> {
  await initSchema();
  await initSchema(); // idempotente

  const users = new UserRepository();
  const caixinhas = new CaixinhaRepository();
  const email = `teste-${Date.now()}@cofrinhoxp.test`;
  const user = await users.create({ nome: 'Teste', email, senhaHash: 'hash' });

  try {
    // FUNCTION fn_calcular_nivel_xp
    const niveis = await query<{ a: number; b: number; c: number; d: number }>(
      'SELECT fn_calcular_nivel_xp(0) AS a, fn_calcular_nivel_xp(199) AS b, fn_calcular_nivel_xp(200) AS c, fn_calcular_nivel_xp($1::int) AS d',
      [450],
    );
    assert.deepEqual(niveis[0], { a: 1, b: 1, c: 2, d: 3 });

    const alvo = await caixinhas.create({
      ownerId: user.id, titulo: 'Meta A', categoria: 'Teste', valorAlvo: 200,
      prioridadePeso: 1.5, aporteMinimoMensal: 10, aporteMaximoMensal: 150,
    });
    const outra = await caixinhas.create({
      ownerId: user.id, titulo: 'Meta B', categoria: 'Teste', valorAlvo: 1000,
      prioridadePeso: 1, aporteMinimoMensal: 0, aporteMaximoMensal: 500,
    });

    // PROCEDURE + TRIGGER: R$ 150 -> 10 XP (1 bloco de R$ 100 = 10) + 25 = 35 XP
    const d1 = await caixinhas.registrarDeposito(user.id, alvo.id, 150);
    assert.equal(d1.valor, 150);
    assert.equal(d1.xpGanho, 35);
    let u = await users.findById(user.id);
    assert.equal(u?.xp, 35);
    assert.equal(u?.nivel, 1);
    assert.equal(u?.streakDias, 1);
    assert.deepEqual(u?.badges, ['PRIMEIRO_APORTE']);
    assert.equal((await caixinhas.findByIdAndOwner(alvo.id, user.id))?.valorAtual, 150);

    // Teto: pede 500, faltam 50 -> limita a 50 (0 blocos + 25 XP) e conclui a meta
    const d2 = await caixinhas.registrarDeposito(user.id, alvo.id, 500);
    assert.equal(d2.valor, 50);
    assert.equal(d2.xpGanho, 25);
    u = await users.findById(user.id);
    assert.equal(u?.xp, 60);
    assert.equal(u?.streakDias, 1, 'segundo aporte no mesmo dia mantém o streak');
    assert.deepEqual(u?.badges, ['PRIMEIRO_APORTE', 'META_CONCLUIDA']);

    // Erros tratados pela procedure
    await esperarErro('CX409', () => caixinhas.registrarDeposito(user.id, alvo.id, 10)); // meta concluída
    await esperarErro('CX422', () => caixinhas.registrarDeposito(user.id, outra.id, 0)); // valor inválido
    await esperarErro('CX404', () => caixinhas.registrarDeposito('00000000-0000-0000-0000-000000000000', outra.id, 10)); // outro dono

    // Gamificação via repository (bônus de otimização reutiliza a função de nível)
    const bonus = await users.adicionarXp(user.id, 150);
    assert.equal(bonus?.xp, 210);
    assert.equal(bonus?.nivel, 2);

    // Auditoria gravada pela trigger
    const audit = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM audit_logs WHERE user_id = $1 AND acao = 'DEPOSITO_REALIZADO'`,
      [user.id],
    );
    assert.equal(audit[0].total, 2);

    // VIEW: três depósitos em Meta B não podem duplicar a soma do patrimônio
    await caixinhas.registrarDeposito(user.id, outra.id, 100);
    await caixinhas.registrarDeposito(user.id, outra.id, 100);
    await caixinhas.registrarDeposito(user.id, outra.id, 300);
    const [view] = await query<{ total: number; patrimonio: number; pct: number; nivel: number }>(
      `SELECT total_caixinhas AS total, patrimonio_acumulado AS patrimonio,
              percentual_medio_metas AS pct, nivel
         FROM vw_ranking_e_progresso_usuarios WHERE user_id = $1`,
      [user.id],
    );
    assert.equal(view.total, 2);
    assert.equal(view.patrimonio, 700); // 200 + 500
    assert.equal(view.pct, 75); // média de 100% e 50%

    // Integridade: CHECK constraints
    await esperarErro('23514', () =>
      query('UPDATE caixinhas SET prioridade_peso = 3 WHERE id = $1', [outra.id]),
    );

    // Injeção: entrada hostil é tratada como dado, não como SQL
    assert.equal(await users.findByEmail("x' OR '1'='1"), null);
  } finally {
    await users.deleteById(user.id);
    await query('DELETE FROM audit_logs WHERE user_id = $1', [user.id]);
  }

  console.log('✔ schema SQL validado: função, trigger, procedure, view, constraints e idempotência');
}

main()
  .catch((error) => {
    console.error('✘ falha no teste de banco:', error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
