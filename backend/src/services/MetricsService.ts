import { env } from '../config/env';
import { MetricsRepository } from '../repositories/MetricsRepository';
import { round2 } from '../utils/money';

export type Classificacao = 'Elite' | 'Alta' | 'Média' | 'Baixa' | 'Sem dados';

const percentual = (parte: number, total: number): number => (total > 0 ? round2((parte / total) * 100) : 0);

/** Faixas de desempenho do framework DORA (Accelerate), usadas como referência indicativa. */
export function classificarFrequencia(deploysPorDia: number): Classificacao {
  if (deploysPorDia >= 1) return 'Elite';
  if (deploysPorDia >= 1 / 7) return 'Alta';
  if (deploysPorDia >= 1 / 30) return 'Média';
  return deploysPorDia > 0 ? 'Baixa' : 'Sem dados';
}

export function classificarLeadTime(segundos: number | null): Classificacao {
  if (segundos === null) return 'Sem dados';
  if (segundos < 86_400) return 'Elite';
  if (segundos < 7 * 86_400) return 'Alta';
  if (segundos < 30 * 86_400) return 'Média';
  return 'Baixa';
}

export function classificarFalhas(pct: number, base: number): Classificacao {
  if (base === 0) return 'Sem dados';
  if (pct <= 5) return 'Elite';
  if (pct <= 10) return 'Alta';
  if (pct <= 15) return 'Média';
  return 'Baixa';
}

export function classificarMttr(segundos: number | null): Classificacao {
  if (segundos === null) return 'Sem dados';
  if (segundos < 3_600) return 'Elite';
  if (segundos < 86_400) return 'Alta';
  if (segundos < 7 * 86_400) return 'Média';
  return 'Baixa';
}

export class MetricsService {
  constructor(private readonly repo = new MetricsRepository()) {}

  async devops(dias: number) {
    const [deploys, http, incidentes, ativacao, tpv, retencao, otimizador] = await Promise.all([
      this.repo.deploys(dias),
      this.repo.http(dias),
      this.repo.incidentes(dias),
      this.repo.ativacao(),
      this.repo.tpv(dias),
      this.repo.retencao(),
      this.repo.otimizador(),
    ]);

    // --- DORA ---
    const deploysComSucesso = deploys.total - deploys.falhos;
    const deploysPorDia = deploysComSucesso / dias;

    const { commitEm, deployEm } = env.RELEASE;
    const leadTimeAtual = commitEm ? Math.max(0, Math.round((Date.parse(deployEm) - Date.parse(commitEm)) / 1000)) : null;
    const leadTimeSegundos = deploys.leadMedioSegundos !== null ? Math.round(deploys.leadMedioSegundos) : leadTimeAtual;

    const baseTransacoes = http.total + deploys.total;
    const falhas = http.erros5xx + deploys.falhos;
    const cfr = percentual(falhas, baseTransacoes);

    const mttrSegundos = incidentes.mttrSegundos !== null ? Math.round(incidentes.mttrSegundos) : null;

    return {
      geradoEm: new Date().toISOString(),
      janelaDias: dias,
      release: env.RELEASE,
      dora: {
        deploymentFrequency: {
          deploysComSucesso,
          porDia: round2(deploysPorDia),
          porSemana: round2(deploysPorDia * 7),
          classificacao: classificarFrequencia(deploysPorDia),
          fonte: deploys.simulados > 0 ? 'registrado+simulado' : 'registrado',
        },
        leadTimeForChanges: {
          segundos: leadTimeSegundos,
          horas: leadTimeSegundos !== null ? round2(leadTimeSegundos / 3600) : null,
          releaseAtualSegundos: leadTimeAtual,
          classificacao: classificarLeadTime(leadTimeSegundos),
          fonte: deploys.leadMedioSegundos !== null ? 'media_dos_deploys' : leadTimeAtual !== null ? 'variaveis_de_build' : 'sem_dados',
        },
        changeFailureRate: {
          percentual: cfr,
          falhas5xx: http.erros5xx,
          deploysComFalha: deploys.falhos,
          totalRequisicoes: http.total,
          totalDeploys: deploys.total,
          classificacao: classificarFalhas(cfr, baseTransacoes),
        },
        mttr: {
          segundos: mttrSegundos,
          minutos: mttrSegundos !== null ? round2(mttrSegundos / 60) : null,
          incidentesResolvidos: incidentes.resolvidos,
          classificacao: classificarMttr(mttrSegundos),
          fonte: incidentes.resolvidos === 0
              ? 'sem_incidentes_registrados'
              : incidentes.simulados === 0
                ? 'registrado'
                : incidentes.simulados === incidentes.resolvidos
                  ? 'simulado'
                  : 'registrado+simulado',
        },
      },
      produto: {
        ativacaoCaixinhas: {
          totalCaixinhas: ativacao.totalCaixinhas,
          caixinhasComAporte: ativacao.caixinhasAtivadas,
          taxaAtivacaoPercentual: percentual(ativacao.caixinhasAtivadas, ativacao.totalCaixinhas),
          usuariosComCaixinhaPercentual: percentual(ativacao.usuariosComCaixinha, ativacao.totalUsuarios),
        },
        tpvAportes: {
          volumeNaJanela: round2(tpv.tpvJanela),
          aportesNaJanela: tpv.aportesJanela,
          volumeTotal: round2(tpv.tpvTotal),
          aportesTotal: tpv.aportesTotal,
          ticketMedio: tpv.aportesTotal > 0 ? round2(tpv.tpvTotal / tpv.aportesTotal) : 0,
        },
        retencao: {
          streakMedioDias: round2(retencao.streakMedio),
          usuariosComAporte: retencao.usuariosComAporte,
          ativosUltimos7Dias: retencao.ativos7d,
          retencao7DiasPercentual: percentual(retencao.ativos7d, retencao.usuariosComAporte),
        },
        adocaoOtimizadorSimplex: {
          usuariosQueUsaram: otimizador.usuariosOtimizador,
          taxaAdocaoPercentual: percentual(otimizador.usuariosOtimizador, otimizador.usuarios),
          otimizacoesCalculadas: otimizador.totalOtimizacoes,
          otimizacoesSimplex: otimizador.simplex,
          taxaAplicacaoPercentual: percentual(otimizador.aplicadas, otimizador.totalOtimizacoes),
        },
      },
    };
  }
}
