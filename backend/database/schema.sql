-- =====================================================================
-- CofrinhoXP - schema PostgreSQL 16
-- Idempotente: pode ser executado a cada boot (npm run db:init).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) FUNCTION: nível a partir do XP (determinística, reutilizada em
--    consultas, triggers e repositories)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_calcular_nivel_xp(p_xp INT)
RETURNS INT
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT FLOOR(GREATEST(p_xp, 0) / 200)::INT + 1;
$$;

-- ---------------------------------------------------------------------
-- 2) TABELAS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome             VARCHAR(80)  NOT NULL,
  email            VARCHAR(120) NOT NULL UNIQUE,
  senha_hash       TEXT         NOT NULL,
  role             VARCHAR(10)  NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  xp               INT          NOT NULL DEFAULT 0 CHECK (xp >= 0),
  nivel            INT          NOT NULL DEFAULT 1 CHECK (nivel >= 1),
  streak_dias      INT          NOT NULL DEFAULT 0 CHECK (streak_dias >= 0),
  badges           TEXT[]       NOT NULL DEFAULT '{}',
  -- Dia (fuso de São Paulo) do último aporte; base do cálculo de sequência.
  ultimo_aporte_em DATE,
  created_at       TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS caixinhas (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id             UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  titulo               VARCHAR(80)   NOT NULL,
  categoria            VARCHAR(40)   NOT NULL DEFAULT 'Geral',
  valor_alvo           NUMERIC(12,2) NOT NULL CHECK (valor_alvo > 0),
  valor_atual          NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (valor_atual >= 0),
  prioridade_peso      NUMERIC(3,2)  NOT NULL DEFAULT 1 CHECK (prioridade_peso BETWEEN 1 AND 2),
  aporte_minimo_mensal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (aporte_minimo_mensal >= 0),
  aporte_maximo_mensal NUMERIC(12,2) NOT NULL CHECK (aporte_maximo_mensal > 0),
  created_at           TIMESTAMP     NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_caixinhas_aportes CHECK (aporte_maximo_mensal >= aporte_minimo_mensal)
);
CREATE INDEX IF NOT EXISTS idx_caixinhas_owner ON caixinhas(owner_id);

CREATE TABLE IF NOT EXISTS depositos (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caixinha_id UUID          NOT NULL REFERENCES caixinhas(id) ON DELETE CASCADE,
  user_id     UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  valor       NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  xp_ganho    INT           NOT NULL DEFAULT 0 CHECK (xp_ganho >= 0),
  criado_em   TIMESTAMP     NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_depositos_caixinha ON depositos(caixinha_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_depositos_user     ON depositos(user_id, criado_em DESC);

CREATE TABLE IF NOT EXISTS otimizacoes_log (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  strategy             VARCHAR(20)   NOT NULL DEFAULT 'SIMPLEX' CHECK (strategy IN ('SIMPLEX', 'PROPORTIONAL')),
  orcamento_disponivel NUMERIC(12,2) NOT NULL CHECK (orcamento_disponivel >= 0),
  resultado_z          NUMERIC(12,2) NOT NULL,
  alocacao_json        JSONB         NOT NULL DEFAULT '[]'::jsonb,
  -- Preenchido ao aplicar as sugestões (impede aplicar duas vezes).
  aplicado_em          TIMESTAMP,
  criado_em            TIMESTAMP     NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_otimizacoes_user ON otimizacoes_log(user_id, criado_em DESC);

-- Sem FK em user_id: a trilha de auditoria sobrevive à remoção do usuário.
CREATE TABLE IF NOT EXISTS audit_logs (
  id        SERIAL PRIMARY KEY,
  user_id   UUID,
  acao      VARCHAR(100) NOT NULL,
  detalhes  JSONB,
  criado_em TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id, criado_em DESC);

-- Observabilidade: requisições HTTP, deploys, incidentes e eventos de produto.
CREATE TABLE IF NOT EXISTS telemetry_events (
  id          BIGSERIAL PRIMARY KEY,
  tipo        VARCHAR(40) NOT NULL,
  user_id     UUID,
  rota        VARCHAR(200),
  metodo      VARCHAR(10),
  status_code INT,
  duracao_ms  INT,
  valor       NUMERIC(14,2),
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  criado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_telemetry_tipo_data ON telemetry_events(tipo, criado_em DESC);

-- ---------------------------------------------------------------------
-- 3) TRIGGER: efeitos de um depósito (saldo, XP, nível, streak, badges,
--    auditoria). Dispara AFTER INSERT ON depositos.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_trigger_apos_deposito()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_valor_atual NUMERIC;
  v_valor_alvo  NUMERIC;
  v_meta        BOOLEAN;
  v_hoje        DATE := (NOW() AT TIME ZONE 'America/Sao_Paulo')::DATE;
BEGIN
  UPDATE caixinhas
     SET valor_atual = valor_atual + NEW.valor
   WHERE id = NEW.caixinha_id
     AND owner_id = NEW.user_id
  RETURNING valor_atual, valor_alvo INTO v_valor_atual, v_valor_alvo;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Caixinha % não pertence ao usuário %.', NEW.caixinha_id, NEW.user_id
      USING ERRCODE = 'CX404';
  END IF;

  v_meta := v_valor_atual >= v_valor_alvo;

  UPDATE users u
     SET xp = u.xp + NEW.xp_ganho,
         nivel = fn_calcular_nivel_xp(u.xp + NEW.xp_ganho),
         streak_dias = CASE
           WHEN u.ultimo_aporte_em IS NULL        THEN 1
           WHEN u.ultimo_aporte_em = v_hoje       THEN GREATEST(u.streak_dias, 1)
           WHEN u.ultimo_aporte_em = v_hoje - 1   THEN u.streak_dias + 1
           ELSE 1
         END,
         ultimo_aporte_em = v_hoje,
         badges = CASE
           WHEN 'PRIMEIRO_APORTE' = ANY(u.badges) THEN u.badges
           ELSE array_append(u.badges, 'PRIMEIRO_APORTE')
         END
   WHERE u.id = NEW.user_id;

  IF v_meta THEN
    UPDATE users
       SET badges = array_append(badges, 'META_CONCLUIDA')
     WHERE id = NEW.user_id
       AND NOT ('META_CONCLUIDA' = ANY(badges));
  END IF;

  INSERT INTO audit_logs (user_id, acao, detalhes)
  VALUES (
    NEW.user_id,
    'DEPOSITO_REALIZADO',
    jsonb_build_object(
      'depositoId',    NEW.id,
      'caixinhaId',    NEW.caixinha_id,
      'valor',         NEW.valor,
      'xpGanho',       NEW.xp_ganho,
      'metaConcluida', v_meta
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_apos_deposito ON depositos;
CREATE TRIGGER trg_apos_deposito
  AFTER INSERT ON depositos
  FOR EACH ROW
  EXECUTE FUNCTION fn_trigger_apos_deposito();

-- ---------------------------------------------------------------------
-- 4) STORED PROCEDURE: depósito atômico (valida, calcula XP, insere e
--    deixa a trigger aplicar os efeitos). O INOUT opcional devolve o id
--    do depósito; a chamada de 3 argumentos continua válida.
--    Erros: CX422 valor inválido, CX404 caixinha inexistente,
--           CX409 meta já concluída.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_registrar_deposito(
  p_user_id      UUID,
  p_caixinha_id  UUID,
  p_valor        NUMERIC,
  INOUT p_deposito_id UUID DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_alvo     NUMERIC;
  v_atual    NUMERIC;
  v_restante NUMERIC;
  v_valor    NUMERIC;
  v_xp       INT;
BEGIN
  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'O valor do depósito deve ser maior que zero.' USING ERRCODE = 'CX422';
  END IF;

  -- Trava a linha: depósitos concorrentes na mesma caixinha são serializados.
  SELECT valor_alvo, valor_atual
    INTO v_alvo, v_atual
    FROM caixinhas
   WHERE id = p_caixinha_id AND owner_id = p_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Caixinha não encontrada.' USING ERRCODE = 'CX404';
  END IF;

  v_restante := v_alvo - v_atual;
  IF v_restante <= 0 THEN
    RAISE EXCEPTION 'Esta meta já foi concluída.' USING ERRCODE = 'CX409';
  END IF;

  -- Teto: nunca ultrapassa o que falta para a meta.
  v_valor := ROUND(LEAST(p_valor, v_restante), 2);

  -- +10 XP a cada R$ 100 completos + 25 XP de bônus por aporte.
  v_xp := FLOOR(v_valor / 100)::INT * 10 + 25;

  INSERT INTO depositos (caixinha_id, user_id, valor, xp_ganho)
  VALUES (p_caixinha_id, p_user_id, v_valor, v_xp)
  RETURNING id INTO p_deposito_id;
END;
$$;

-- ---------------------------------------------------------------------
-- 5) VIEW: ranking e progresso. Junta apenas users x caixinhas (1:N),
--    então as somas não são duplicadas por outras relações.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_ranking_e_progresso_usuarios AS
SELECT
  u.id   AS user_id,
  u.nome,
  u.nivel,
  u.xp,
  CASE
    WHEN u.ultimo_aporte_em >= (NOW() AT TIME ZONE 'America/Sao_Paulo')::DATE - 1
    THEN u.streak_dias ELSE 0
  END AS streak_dias,
  COUNT(c.id)::INT AS total_caixinhas,
  COALESCE(SUM(c.valor_atual), 0) AS patrimonio_acumulado,
  COALESCE(ROUND(AVG(LEAST(c.valor_atual / c.valor_alvo, 1)) * 100, 2), 0) AS percentual_medio_metas
FROM users u
LEFT JOIN caixinhas c ON c.owner_id = u.id
GROUP BY u.id;
