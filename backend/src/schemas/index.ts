import { z } from 'zod';
import { round2 } from '../utils/money';

/** Número estrito (sem coerção de strings/arrays) arredondado para centavos. */
const dinheiro = (min: number, mensagem: string) =>
  z
    .number({ invalid_type_error: mensagem, required_error: mensagem })
    .finite(mensagem)
    .min(min, mensagem)
    .max(1_000_000_000, 'Valor muito alto.')
    .transform(round2);

export const objectIdSchema = z.string().uuid('Identificador inválido.');
export const idParamsSchema = z.object({ id: objectIdSchema });

export const registerSchema = z.object({
  nome: z.string().trim().min(2, 'Informe seu nome.').max(80, 'Nome muito longo.'),
  email: z.string().trim().toLowerCase().email('E-mail inválido.').max(120, 'E-mail muito longo.'),
  senha: z.string().min(8, 'A senha deve ter ao menos 8 caracteres.').max(72, 'A senha deve ter no máximo 72 caracteres.'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido.'),
  senha: z.string().min(1, 'Informe a senha.').max(72, 'Senha inválida.'),
});

export const criarCaixinhaSchema = z
  .object({
    titulo: z.string().trim().min(1, 'Informe o título.').max(80, 'Título muito longo.'),
    categoria: z.string().trim().min(1).max(40).default('Geral'),
    valorAlvo: dinheiro(0.01, 'O valor alvo deve ser maior que zero.'),
    prioridadePeso: z
      .number({ invalid_type_error: 'Prioridade inválida.', required_error: 'Informe a prioridade.' })
      .min(1, 'A prioridade deve estar entre 1.0 e 2.0.')
      .max(2, 'A prioridade deve estar entre 1.0 e 2.0.'),
    aporteMinimoMensal: dinheiro(0, 'O aporte mínimo mensal não pode ser negativo.'),
    aporteMaximoMensal: dinheiro(0.01, 'O aporte máximo mensal deve ser maior que zero.'),
  })
  .refine((d) => d.aporteMaximoMensal >= d.aporteMinimoMensal, {
    message: 'O aporte máximo mensal deve ser maior ou igual ao mínimo.',
    path: ['aporteMaximoMensal'],
  });

export const depositarSchema = z.object({
  valor: dinheiro(0.01, 'O valor do depósito deve ser maior que zero.'),
});

export const otimizarSchema = z.object({
  orcamentoDisponivel: dinheiro(0.01, 'O orçamento disponível deve ser maior que zero.'),
  strategy: z.enum(['SIMPLEX', 'PROPORTIONAL']).default('SIMPLEX'),
});

export const aplicarSchema = z.object({
  logId: objectIdSchema,
});

export const rankingQuerySchema = z.object({
  limite: z.coerce.number().int().min(1).max(100).default(20),
});

export const metricsQuerySchema = z.object({
  dias: z.coerce.number().int().min(1).max(365).default(30),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CriarCaixinhaInput = z.infer<typeof criarCaixinhaSchema>;
export type DepositarInput = z.infer<typeof depositarSchema>;
export type OtimizarInput = z.infer<typeof otimizarSchema>;
export type AplicarInput = z.infer<typeof aplicarSchema>;
