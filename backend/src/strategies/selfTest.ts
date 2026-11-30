/**
 * Auto-teste das strategies (sem banco): `npm run test:strategies`.
 * Falha com exit code 1 se algum cenário não bater.
 */
import assert from 'node:assert/strict';
import type { Caixinha } from '../types/domain';
import { OrcamentoInsuficienteError, ProportionalAllocationStrategy, SimplexAllocationStrategy } from './index';

const demo: Caixinha[] = [
  { id: 'a', titulo: 'Reserva de Emergência', categoria: 'Segurança', valorAlvo: 10000, valorAtual: 2500, prioridadePeso: 2, aporteMinimoMensal: 300, aporteMaximoMensal: 1500 },
  { id: 'b', titulo: 'Notebook Dev', categoria: 'Tecnologia', valorAlvo: 6000, valorAtual: 1200, prioridadePeso: 1.5, aporteMinimoMensal: 200, aporteMaximoMensal: 1000 },
  { id: 'c', titulo: 'Viagem Férias', categoria: 'Lazer', valorAlvo: 4000, valorAtual: 800, prioridadePeso: 1, aporteMinimoMensal: 100, aporteMaximoMensal: 800 },
];

const simplex = new SimplexAllocationStrategy();
const proporcional = new ProportionalAllocationStrategy();
const valores = (r: { alocacao: { valorSugerido: number }[] }) => r.alocacao.map((a) => a.valorSugerido);

// 1) Orçamento 1500: prioridade maior recebe o excedente após cobrir os mínimos das demais.
let r = simplex.calculate(1500, demo);
assert.deepEqual(valores(r), [1200, 200, 100]);
assert.equal(r.resultadoZ, 2800);

// 2) Orçamento folgado: todas no teto (800 + 1000 + 1500 = 3300).
r = simplex.calculate(10000, demo);
assert.deepEqual(valores(r), [1500, 1000, 800]);
assert.equal(r.resultadoZ, 3000 + 1500 + 800);

// 3) Orçamento exatamente igual à soma dos mínimos: aloca só os mínimos.
r = simplex.calculate(600, demo);
assert.deepEqual(valores(r), [300, 200, 100]);

// 4) Orçamento menor que a soma dos mínimos: inviável -> erro tratado.
assert.throws(() => simplex.calculate(500, demo), (e: unknown) => {
  assert.ok(e instanceof OrcamentoInsuficienteError);
  assert.equal(e.status, 422);
  assert.match(e.message, /não cobre os aportes mínimos/);
  return true;
});

// 5) Teto limitado pelo que falta para a meta: faltam só 50 na reserva.
r = simplex.calculate(1500, [{ ...demo[0], valorAtual: 9950 }, demo[1], demo[2]]);
assert.deepEqual(valores(r), [50, 1000, 450]);

// 6) Caixinha concluída fica fora do problema.
r = simplex.calculate(1000, [{ ...demo[0], valorAtual: 10000 }, demo[1], demo[2]]);
assert.equal(r.alocacao.length, 2);
assert.deepEqual(valores(r), [900, 100]);

// 7) Proporcional: divide pelo peso (2 : 1.5 : 1 sobre 900 = 400 / 300 / 200).
r = proporcional.calculate(900, demo);
assert.deepEqual(valores(r), [400, 300, 200]);

// 8) Proporcional com teto: sobra redistribuída entre as não saturadas.
r = proporcional.calculate(3000, [{ ...demo[0], aporteMaximoMensal: 500 }, demo[1], demo[2]]);
assert.equal(r.alocacao[0].valorSugerido, 500);
assert.ok(r.alocacao[1].valorSugerido <= 1000 && r.alocacao[2].valorSugerido <= 800);
assert.ok(valores(r).reduce((a, b) => a + b, 0) <= 3000);

console.log('✔ todos os cenários das strategies passaram');
