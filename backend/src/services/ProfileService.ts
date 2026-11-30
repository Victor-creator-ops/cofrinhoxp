import { CaixinhaRepository } from '../repositories/CaixinhaRepository';
import { UserRepository } from '../repositories/UserRepository';
import { AppError } from '../utils/AppError';
import { round2, sum } from '../utils/money';
import { toGamificacaoDTO, toUsuarioDTO } from './dto';

export class ProfileService {
  constructor(
    private readonly users = new UserRepository(),
    private readonly caixinhas = new CaixinhaRepository(),
  ) {}

  async getMe(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new AppError(404, 'Usuário não encontrado.');

    const rows = await this.caixinhas.findByOwner(userId);
    const patrimonioTotal = round2(sum(rows.map((r) => r.valorAtual)));
    const valorAlvoTotal = round2(sum(rows.map((r) => r.valorAlvo)));

    return {
      usuario: toUsuarioDTO(user),
      gamificacao: toGamificacaoDTO(user),
      resumo: {
        totalCaixinhas: rows.length,
        patrimonioTotal,
        valorAlvoTotal,
        progressoGeral: valorAlvoTotal > 0 ? Math.min(1, patrimonioTotal / valorAlvoTotal) : 0,
        metasConcluidas: rows.filter((r) => r.valorAtual >= r.valorAlvo).length,
      },
    };
  }
}
