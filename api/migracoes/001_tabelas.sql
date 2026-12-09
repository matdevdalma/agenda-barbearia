-- =====================================================================
-- MODELO DE DADOS — multi-barbearia (um servidor atende vários clientes)
-- =====================================================================
-- Como isso vira produto: cada barbearia que paga a mensalidade é uma
-- linha em "barbearias". Todas as outras tabelas têm barbearia_id, e TODA
-- consulta da API filtra por ele: é isso que impede o dono da barbearia A
-- de ver os clientes da barbearia B (multi-tenant com banco compartilhado).
--
-- Dinheiro em CENTAVOS (INTEGER): FLOAT erra contas (0.1 + 0.2 = 0.30000000000000004).
-- Datas em TIMESTAMPTZ (instante absoluto, guardado em UTC); a conversão para
-- o horário local usa o fuso de cada barbearia.

-- Precisa da extensão btree_gist para a regra "sem horário sobreposto" lá embaixo.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE barbearias (
  id               SERIAL PRIMARY KEY,
  -- aparece na URL pública: /api/b/navalha-dourada/...
  slug             TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nome             TEXT NOT NULL,
  whatsapp         TEXT NOT NULL DEFAULT '',          -- só números: 55 + DDD + número
  fuso             TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  intervalo_min    INTEGER NOT NULL DEFAULT 30 CHECK (intervalo_min BETWEEN 5 AND 120),
  antecedencia_min INTEGER NOT NULL DEFAULT 60 CHECK (antecedencia_min >= 0),
  dias_a_frente    INTEGER NOT NULL DEFAULT 14 CHECK (dias_a_frente BETWEEN 1 AND 90),
  -- false = mensalidade atrasada ou contrato encerrado: o site público para de agendar,
  -- mas nada é apagado (reativar é só voltar para true).
  ativa            BOOLEAN NOT NULL DEFAULT true,
  criada_em        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Um registro por dia da semana aberto. Dia sem linha = fechado.
CREATE TABLE horarios_funcionamento (
  barbearia_id INTEGER NOT NULL REFERENCES barbearias(id) ON DELETE CASCADE,
  dia_semana   SMALLINT NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),  -- 0 = domingo
  abre         TIME NOT NULL,
  fecha        TIME NOT NULL,
  PRIMARY KEY (barbearia_id, dia_semana),
  CHECK (fecha > abre)
);

CREATE TABLE servicos (
  id             SERIAL PRIMARY KEY,
  barbearia_id   INTEGER NOT NULL REFERENCES barbearias(id) ON DELETE CASCADE,
  nome           TEXT NOT NULL,
  descricao      TEXT NOT NULL DEFAULT '',
  preco_centavos INTEGER NOT NULL CHECK (preco_centavos >= 0),
  duracao_min    INTEGER NOT NULL CHECK (duracao_min BETWEEN 5 AND 480),
  -- "Apagar" um serviço só desativa: agendamentos antigos continuam apontando para ele.
  ativo          BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX servicos_barbearia ON servicos (barbearia_id);

CREATE TABLE barbeiros (
  id            SERIAL PRIMARY KEY,
  barbearia_id  INTEGER NOT NULL REFERENCES barbearias(id) ON DELETE CASCADE,
  nome          TEXT NOT NULL,
  especialidade TEXT NOT NULL DEFAULT '',
  ativo         BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX barbeiros_barbearia ON barbeiros (barbearia_id);

-- Quem entra no painel. O e-mail é único no sistema todo: o login descobre a barbearia por ele.
CREATE TABLE administradores (
  id           SERIAL PRIMARY KEY,
  barbearia_id INTEGER NOT NULL REFERENCES barbearias(id) ON DELETE CASCADE,
  nome         TEXT NOT NULL,
  email        TEXT NOT NULL UNIQUE,
  senha_hash   TEXT NOT NULL            -- NUNCA a senha: veja src/seguranca/senha.ts
);

CREATE TABLE agendamentos (
  id               SERIAL PRIMARY KEY,
  barbearia_id     INTEGER NOT NULL REFERENCES barbearias(id) ON DELETE CASCADE,
  servico_id       INTEGER NOT NULL REFERENCES servicos(id),
  barbeiro_id      INTEGER NOT NULL REFERENCES barbeiros(id),
  cliente_nome     TEXT NOT NULL,
  cliente_telefone TEXT NOT NULL,
  inicio           TIMESTAMPTZ NOT NULL,
  fim              TIMESTAMPTZ NOT NULL,
  -- Cópia do preço no momento do agendamento: se o dono aumentar o preço amanhã,
  -- o histórico e o faturamento antigos não mudam.
  preco_centavos   INTEGER NOT NULL CHECK (preco_centavos >= 0),
  status           TEXT NOT NULL DEFAULT 'confirmado'
                   CHECK (status IN ('confirmado', 'cancelado', 'concluido', 'faltou')),
  -- Código secreto que o cliente recebe para consultar/cancelar sem ter conta.
  codigo           TEXT NOT NULL UNIQUE,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (fim > inicio),

  -- A REGRA MAIS IMPORTANTE, garantida pelo próprio banco: o mesmo barbeiro não pode
  -- ter dois agendamentos confirmados com horários que se cruzam (&& = "se sobrepõem").
  -- Mesmo que dois clientes cliquem no mesmo horário no mesmo milissegundo, só um
  -- INSERT passa; o outro recebe o erro 23P01, que a API transforma em 409.
  EXCLUDE USING gist (barbeiro_id WITH =, tstzrange(inicio, fim) WITH &&)
    WHERE (status = 'confirmado')
);
CREATE INDEX agendamentos_barbearia_inicio ON agendamentos (barbearia_id, inicio);
