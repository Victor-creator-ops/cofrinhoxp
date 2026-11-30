import { RankingRepository } from '../repositories/RankingRepository';

export class RankingService {
  constructor(private readonly ranking = new RankingRepository()) {}

  async listar(userId: string, limite: number) {
    const linhas = await this.ranking.listar(limite);
    return linhas.map((linha) => ({ ...linha, voce: linha.userId === userId }));
  }
}
