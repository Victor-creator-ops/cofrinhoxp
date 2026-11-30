import { eventBus } from '../observers/EventBus';
import { CaixinhaRepository } from '../repositories/CaixinhaRepository';
import { OtimizacaoLogRepository } from '../repositories/OtimizacaoLogRepository';
import type { OtimizarInput } from '../schemas';
import { getStrategy } from '../strategies';
import { AppError } from '../utils/AppError';
import { XP_BONUS_OTIMIZACAO } from '../utils/gamification';
import { round2, sum } from '../utils/money';
import { CaixinhaService } from './CaixinhaService';
import { GamificationService } from './GamificationService';

export class OtimizacaoService {
  constructor(
    private readonly caixinhas = new CaixinhaRepository(),
    private readonly logs = new OtimizacaoLogRepository(),
    private readonly caixinhaService = new CaixinhaService(),
    private readonly gamificacao = new GamificationService(),
  ) {}

  async otimizar(userId: string, { orcamentoDisponivel, strategy }: OtimizarInput) {
    const rows = await this.caixinhas.findByOwner(userId);
    const ativas = rows.map((r) => this.caixinhas.toDomain(r)).filter((c) => c.valorAtual < c.valorAlvo);
    if (ativas.length === 0) {
      throw new AppError(422, 'Você não possui caixinhas ativas para otimizar. Crie uma caixinha primeiro.');
    }

    const { resultadoZ, alocacao } = getStrategy(strategy).calculate(orcamentoDisponivel, ativas);

    const log = await this.logs.create({ userId, strategy, orcamentoDisponivel, resultadoZ, alocacao });

    const totalAlocado = round2(sum(alocacao.map((a) => a.valorSugerido)));
    return {
      logId: log.id,
      strategy,
      orcamentoDisponivel,
      resultadoZ,
      totalAlocado,
      sobra: round2(orcamentoDisponivel - totalAlocado),
      sugestoes: alocacao,
    };
  }

  /** Aplica de uma vez todas as sugestões de um log de otimização e concede o bônus de XP. */
  async aplicar(userId: string, logId: string) {
    const log = await this.logs.findByIdAndUser(logId, userId);
    if (!log) throw new AppError(404, 'Otimização não encontrada.');

    const reivindicado = await this.logs.marcarAplicado(logId, userId);
    if (!reivindicado) throw new AppError(409, 'Esta otimização já foi aplicada.');

    try {
      const { resultado, gamificacao, novasBadges, subiuDeNivel } = await this.gamificacao.observar(userId, async () => {
        const aplicados: Array<{ caixinhaId: string; titulo: string; valorDepositado: number; xpGanho: number }> = [];

        for (const item of log.alocacao) {
          if (item.valorSugerido <= 0) continue;
          try {
            const r = await this.caixinhaService.depositar(userId, item.caixinhaId, item.valorSugerido);
            aplicados.push({
              caixinhaId: item.caixinhaId,
              titulo: item.titulo,
              valorDepositado: r.valorDepositado,
              xpGanho: r.xpGanho,
            });
          } catch (error) {
            // Caixinha removida ou já concluída desde o cálculo: ignora e segue com as demais.
            if (error instanceof AppError && (error.status === 404 || error.status === 409)) continue;
            throw error;
          }
        }

        if (aplicados.length === 0) {
          throw new AppError(409, 'Nenhuma sugestão pôde ser aplicada: as caixinhas foram removidas ou concluídas.');
        }

        await eventBus.emit('OTIMIZACAO_APLICADA', { userId, logId, xpBonus: XP_BONUS_OTIMIZACAO });
        return aplicados;
      });

      return { aplicados: resultado, xpBonus: XP_BONUS_OTIMIZACAO, gamificacao, novasBadges, subiuDeNivel };
    } catch (error) {
      if (error instanceof AppError && error.status === 409) await this.logs.desmarcarAplicado(logId, userId);
      throw error;
    }
  }
}
