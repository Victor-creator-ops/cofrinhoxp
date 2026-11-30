import 'dotenv/config';
import { z, type ZodTypeAny } from 'zod';

/** Variáveis vazias (comuns em docker-compose) são tratadas como ausentes. */
const opcional = <T extends ZodTypeAny>(schema: T) =>
  z.preprocess((valor) => (valor === '' ? undefined : valor), schema.optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1).default('postgres://cofrinhoxp:cofrinhoxp_dev@127.0.0.1:5432/cofrinhoxp'),
  DB_AUTO_INIT: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  JWT_SECRET: opcional(z.string().min(16, 'JWT_SECRET deve ter ao menos 16 caracteres')),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  // Variáveis de build/release (injetadas pela esteira de CI/CD) usadas nas métricas DORA.
  APP_VERSION: z.string().min(1).default('0.0.0-dev'),
  BUILD_SHA: opcional(z.string().min(1)),
  COMMIT_TIMESTAMP: opcional(z.string().datetime({ offset: true })),
  DEPLOY_TIMESTAMP: opcional(z.string().datetime({ offset: true })),
});

const parsed = schema.parse(process.env);

if (parsed.NODE_ENV === 'production' && !parsed.JWT_SECRET) {
  throw new Error('JWT_SECRET é obrigatório em produção.');
}

if (!parsed.JWT_SECRET) {
  console.warn('[env] JWT_SECRET não definido: usando segredo de desenvolvimento. Copie .env.example para .env.');
}

const iniciadoEm = new Date().toISOString();

export const env = {
  ...parsed,
  JWT_SECRET: parsed.JWT_SECRET ?? 'dev-only-secret-troque-em-producao',
  RELEASE: {
    versao: parsed.APP_VERSION,
    sha: parsed.BUILD_SHA ?? null,
    commitEm: parsed.COMMIT_TIMESTAMP ?? null,
    deployEm: parsed.DEPLOY_TIMESTAMP ?? iniciadoEm,
  },
};
