import { UserRepository } from '../repositories/UserRepository';
import { AppError } from '../utils/AppError';
import { toGamificacaoDTO } from './dto';

export class GamificationService {
  constructor(private readonly users = new UserRepository()) {}

  /** Executa `fn` (que dispara depósitos/eventos) e devolve o estado de gamificação resultante + o que mudou. */
  async observar<T>(userId: string, fn: () => Promise<T>) {
    const antes = await this.users.findById(userId);
    const resultado = await fn();
    const depois = await this.users.findById(userId);
    if (!depois) throw new AppError(404, 'Usuário não encontrado.');

    const badgesAntes = new Set(antes?.badges ?? []);
    return {
      resultado,
      gamificacao: toGamificacaoDTO(depois),
      novasBadges: depois.badges.filter((b) => !badgesAntes.has(b)),
      subiuDeNivel: depois.nivel > (antes?.nivel ?? 1),
    };
  }
}
