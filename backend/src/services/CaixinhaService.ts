import { eventBus } from '../observers/EventBus';
import { CaixinhaRepository } from '../repositories/CaixinhaRepository';
import type { CriarCaixinhaInput } from '../schemas';
import { AppError } from '../utils/AppError';
import { GamificationService } from './GamificationService';
import { toCaixinhaDTO } from './dto';

export class CaixinhaService {
  constructor(
    private readonly caixinhas = new CaixinhaRepository(),
    private readonly gamificacao = new GamificationService(),
  ) {}

  async listar(userId: string) {
    const rows = await this.caixinhas.findByOwner(userId);
    const recentes = await this.caixinhas.findDepositosRecentes(rows.map((r) => r.id));
    return rows.map((row) => toCaixinhaDTO(row, recentes.filter((d) => d.caixinhaId === row.id)));
  }

  async criar(userId: string, data: CriarCaixinhaInput) {
    const row = await this.caixinhas.create({ ownerId: userId, ...data });
    return toCaixinhaDTO(row);
  }

  async remover(userId: string, id: string): Promise<void> {
    const removida = await this.caixinhas.deleteByIdAndOwner(id, userId);
    if (!removida) throw new AppError(404, 'Caixinha não encontrada.');
  }

  /**
   * Deposita via stored procedure (que valida, limita ao que falta para a meta,
   * calcula o XP e aciona a trigger) e dispara DEPOSITO_REALIZADO.
   */
  async depositar(userId: string, id: string, valorSolicitado: number) {
    const deposito = await this.caixinhas.registrarDeposito(userId, id, valorSolicitado);
    const atualizada = await this.caixinhas.findByIdAndOwner(id, userId);
    if (!atualizada) throw new AppError(404, 'Caixinha não encontrada.');

    await eventBus.emit('DEPOSITO_REALIZADO', {
      userId,
      caixinhaId: id,
      valor: deposito.valor,
      xpGanho: deposito.xpGanho,
      metaConcluida: atualizada.valorAtual >= atualizada.valorAlvo,
    });

    const recentes = await this.caixinhas.findDepositosRecentes([id]);
    return { caixinha: toCaixinhaDTO(atualizada, recentes), valorDepositado: deposito.valor, xpGanho: deposito.xpGanho };
  }

  /** Versão HTTP: deposita e devolve também o novo estado de gamificação. */
  async depositarComGamificacao(userId: string, id: string, valor: number) {
    const { resultado, gamificacao, novasBadges, subiuDeNivel } = await this.gamificacao.observar(userId, () =>
      this.depositar(userId, id, valor),
    );
    return { ...resultado, gamificacao, novasBadges, subiuDeNivel };
  }
}
