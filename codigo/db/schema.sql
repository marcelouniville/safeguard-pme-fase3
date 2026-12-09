-- =====================================================================================
-- SafeGuard PME | Fase 3 | Banco da plataforma (modelo v2)
-- SGBD: MySQL 8.0.16 ou superior (executado e conferido em MySQL 8.4.10)
-- Equipe: Marcelo Andrejov Junior, João Breis
-- Uso: mysql -u root -p < schema.sql   (ou: npm run db:schema)
-- Evolução do modelo da Fase 2: as 9 tabelas originais continuam, com as mudanças
-- registradas em docs/MUDANCAS_FASE2.md (regra antiga -> regra nova).
-- =====================================================================================

SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS safeguard_pme CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE safeguard_pme;

-- 0. LIMPEZA (permite reexecutar o script) --------------------------------------------
DROP VIEW IF EXISTS vw_diagnostico_concluido;
DROP VIEW IF EXISTS vw_plano_acompanhamento;
DROP PROCEDURE IF EXISTS sp_exigir_diagnostico_aberto;
DROP PROCEDURE IF EXISTS sp_comparar_diagnosticos;
DROP PROCEDURE IF EXISTS sp_excluir_dados_conta;
DROP PROCEDURE IF EXISTS sp_aplicar_retencao;
DROP TABLE IF EXISTS mensagem_assistente;
DROP TABLE IF EXISTS relatorio_gerado;
DROP TABLE IF EXISTS verificacao_site;
DROP TABLE IF EXISTS analise_site;
DROP TABLE IF EXISTS plano_item;
DROP TABLE IF EXISTS resultado_categoria;
DROP TABLE IF EXISTS resposta;
DROP TABLE IF EXISTS diagnostico;
DROP TABLE IF EXISTS recomendacao;
DROP TABLE IF EXISTS opcao;
DROP TABLE IF EXISTS pergunta;
DROP TABLE IF EXISTS categoria;
DROP TABLE IF EXISTS versao_regras;
DROP TABLE IF EXISTS empresa;
DROP TABLE IF EXISTS sessao;
DROP TABLE IF EXISTS auditoria;
DROP TABLE IF EXISTS log_erro;
DROP TABLE IF EXISTS configuracao;
DROP TABLE IF EXISTS conta;

-- 1. CONTAS E SESSÕES -----------------------------------------------------------------

-- Fase 2 (conta) + papel de acesso, segundo fator e marca de demonstração.
CREATE TABLE conta (
    id_conta        INT          NOT NULL AUTO_INCREMENT,
    nome            VARCHAR(100) NOT NULL,
    email           VARCHAR(254) NOT NULL,
    senha_hash      VARCHAR(255) NOT NULL,
    papel           VARCHAR(10)  NOT NULL DEFAULT 'usuario',
    totp_segredo    VARCHAR(255) NULL COMMENT 'Segredo do 2FA cifrado com AES-256-GCM pela aplicação',
    totp_ativo      BOOLEAN      NOT NULL DEFAULT FALSE,
    ativo           BOOLEAN      NOT NULL DEFAULT TRUE,
    demonstracao    BOOLEAN      NOT NULL DEFAULT FALSE,
    criado_em       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ultimo_acesso   DATETIME     NULL,
    CONSTRAINT pk_conta PRIMARY KEY (id_conta),
    CONSTRAINT uq_conta_email UNIQUE (email),
    CONSTRAINT ck_conta_nome CHECK (CHAR_LENGTH(TRIM(nome)) > 0),
    CONSTRAINT ck_conta_email CHECK (email COLLATE utf8mb4_bin = LOWER(email)
        AND email REGEXP '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
    CONSTRAINT ck_conta_senha_hash CHECK (senha_hash REGEXP '^[$][A-Za-z0-9]+[$]'
        AND CHAR_LENGTH(senha_hash) >= 60),
    CONSTRAINT ck_conta_papel CHECK (papel IN ('usuario', 'admin')),
    CONSTRAINT ck_conta_totp CHECK (totp_ativo = FALSE OR totp_segredo IS NOT NULL)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Pessoa que acessa a plataforma (RF01, RF02).';

-- Sessão opaca: o navegador guarda o token, o banco guarda só o SHA-256 dele.
CREATE TABLE sessao (
    id_sessao        BIGINT      NOT NULL AUTO_INCREMENT,
    id_conta         INT         NOT NULL,
    token_hash       CHAR(64)    NOT NULL,
    segundo_fator_ok BOOLEAN     NOT NULL DEFAULT FALSE,
    criada_em        DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ultimo_uso       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em        DATETIME    NOT NULL,
    ip               VARCHAR(45) NULL,
    agente           VARCHAR(200) NULL,
    CONSTRAINT pk_sessao PRIMARY KEY (id_sessao),
    CONSTRAINT uq_sessao_token UNIQUE (token_hash),
    CONSTRAINT fk_sessao_conta FOREIGN KEY (id_conta) REFERENCES conta (id_conta) ON DELETE CASCADE,
    CONSTRAINT ck_sessao_token CHECK (token_hash REGEXP '^[0-9a-f]{64}$')
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Sessões autenticadas; expiradas são removidas pela retenção.';

-- Fase 2 (empresa): deixou de ser uma por conta. Ganhou segmento e marca de demonstração.
CREATE TABLE empresa (
    id_empresa            INT          NOT NULL AUTO_INCREMENT,
    id_conta              INT          NOT NULL,
    nome                  VARCHAR(150) NOT NULL,
    segmento              VARCHAR(80)  NOT NULL,
    numero_colaboradores  INT          NOT NULL,
    demonstracao          BOOLEAN      NOT NULL DEFAULT FALSE,
    criada_em             DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_empresa PRIMARY KEY (id_empresa),
    CONSTRAINT fk_empresa_conta FOREIGN KEY (id_conta) REFERENCES conta (id_conta) ON DELETE RESTRICT,
    CONSTRAINT uq_empresa_conta_nome UNIQUE (id_conta, nome),
    CONSTRAINT ck_empresa_nome CHECK (CHAR_LENGTH(TRIM(nome)) > 0),
    CONSTRAINT ck_empresa_segmento CHECK (CHAR_LENGTH(TRIM(segmento)) > 0),
    CONSTRAINT ck_empresa_colaboradores CHECK (numero_colaboradores >= 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Empresas avaliadas; uma conta pode ter várias.';

-- 2. CATÁLOGO VERSIONADO (perguntas, pesos e recomendações) ---------------------------

-- Cada diagnóstico aponta para a versão das regras usada no cálculo. Versão publicada
-- não muda; para mudar pesos ou perguntas o administrador cria uma nova versão.
CREATE TABLE versao_regras (
    id_versao     SMALLINT     NOT NULL AUTO_INCREMENT,
    numero        SMALLINT     NOT NULL,
    descricao     VARCHAR(300) NOT NULL,
    status        VARCHAR(10)  NOT NULL DEFAULT 'rascunho',
    criada_em     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    publicada_em  DATETIME     NULL,
    vigente       TINYINT GENERATED ALWAYS AS (CASE WHEN status = 'publicada' THEN 1 END) VIRTUAL,
    CONSTRAINT pk_versao_regras PRIMARY KEY (id_versao),
    CONSTRAINT uq_versao_numero UNIQUE (numero),
    CONSTRAINT uq_versao_vigente UNIQUE (vigente),
    CONSTRAINT ck_versao_status CHECK (status IN ('rascunho', 'publicada', 'arquivada')),
    CONSTRAINT ck_versao_publicacao CHECK (status = 'rascunho' OR publicada_em IS NOT NULL)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Versões das regras de pontuação; só uma vigente por vez.';

-- Fase 2 (categoria): 6 -> 9 categorias, com peso próprio na nota geral.
CREATE TABLE categoria (
    id_categoria  SMALLINT     NOT NULL AUTO_INCREMENT,
    id_versao     SMALLINT     NOT NULL,
    codigo        VARCHAR(30)  NOT NULL,
    nome          VARCHAR(60)  NOT NULL,
    descricao     VARCHAR(300) NOT NULL,
    peso          DECIMAL(4,2) NOT NULL,
    icone         VARCHAR(40)  NOT NULL,
    ordem         SMALLINT     NOT NULL,
    CONSTRAINT pk_categoria PRIMARY KEY (id_categoria),
    CONSTRAINT fk_categoria_versao FOREIGN KEY (id_versao) REFERENCES versao_regras (id_versao) ON DELETE RESTRICT,
    CONSTRAINT uq_categoria_codigo UNIQUE (id_versao, codigo),
    CONSTRAINT ck_categoria_peso CHECK (peso > 0 AND peso <= 5),
    CONSTRAINT ck_categoria_nome CHECK (CHAR_LENGTH(TRIM(nome)) > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Categorias de risco avaliadas.';

-- Fase 2 (pergunta): agora com etapa, tipo, peso, ajuda de termo técnico e condição de
-- exibição (questionário adaptativo). Perguntas de perfil e orçamento não têm categoria.
CREATE TABLE pergunta (
    id_pergunta   SMALLINT     NOT NULL AUTO_INCREMENT,
    id_versao     SMALLINT     NOT NULL,
    codigo        VARCHAR(40)  NOT NULL,
    etapa         TINYINT      NOT NULL,
    id_categoria  SMALLINT     NULL,
    tipo          VARCHAR(10)  NOT NULL,
    texto         VARCHAR(300) NOT NULL,
    explicacao    VARCHAR(700) NOT NULL,
    termo         VARCHAR(80)  NULL,
    termo_ajuda   VARCHAR(700) NULL,
    peso          DECIMAL(4,2) NOT NULL DEFAULT 0,
    contexto      VARCHAR(20)  NULL COMMENT 'Multiplicador de contexto: continuidade, dados, remoto, financeiro',
    condicao      JSON         NULL COMMENT 'Quando exibir; nulo = sempre',
    obrigatoria   BOOLEAN      NOT NULL DEFAULT TRUE,
    ordem         SMALLINT     NOT NULL,
    icone         VARCHAR(40)  NULL,
    CONSTRAINT pk_pergunta PRIMARY KEY (id_pergunta),
    CONSTRAINT fk_pergunta_versao FOREIGN KEY (id_versao) REFERENCES versao_regras (id_versao) ON DELETE RESTRICT,
    CONSTRAINT fk_pergunta_categoria FOREIGN KEY (id_categoria) REFERENCES categoria (id_categoria) ON DELETE RESTRICT,
    CONSTRAINT uq_pergunta_codigo UNIQUE (id_versao, codigo),
    CONSTRAINT ck_pergunta_etapa CHECK (etapa BETWEEN 1 AND 10),
    CONSTRAINT ck_pergunta_tipo CHECK (tipo IN ('unica', 'multipla', 'texto', 'numero', 'moeda')),
    CONSTRAINT ck_pergunta_peso CHECK (peso >= 0 AND peso <= 10),
    CONSTRAINT ck_pergunta_contexto CHECK (contexto IS NULL OR contexto IN ('continuidade', 'dados', 'remoto', 'financeiro')),
    CONSTRAINT ck_pergunta_texto CHECK (CHAR_LENGTH(TRIM(texto)) > 0),
    CONSTRAINT ck_pergunta_termo CHECK ((termo IS NULL) = (termo_ajuda IS NULL))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Perguntas do questionário adaptativo.';

-- Fase 2 (opcao_resposta): as opções passaram a ser por pergunta, com valor de 0 a 1.
-- "Não sei informar" tem natureza nao_sei e valor nulo: é ponto não verificado, não zero.
CREATE TABLE opcao (
    id_opcao     INT          NOT NULL AUTO_INCREMENT,
    id_pergunta  SMALLINT     NOT NULL,
    codigo       VARCHAR(30)  NOT NULL,
    rotulo       VARCHAR(160) NOT NULL,
    natureza     VARCHAR(12)  NOT NULL,
    valor        DECIMAL(4,3) NULL,
    exclusiva    BOOLEAN      NOT NULL DEFAULT FALSE,
    ordem        SMALLINT     NOT NULL,
    CONSTRAINT pk_opcao PRIMARY KEY (id_opcao),
    CONSTRAINT fk_opcao_pergunta FOREIGN KEY (id_pergunta) REFERENCES pergunta (id_pergunta) ON DELETE RESTRICT,
    CONSTRAINT uq_opcao_codigo UNIQUE (id_pergunta, codigo),
    CONSTRAINT ck_opcao_natureza CHECK (natureza IN ('pontua', 'nao_sei', 'nao_aplica', 'informativa')),
    CONSTRAINT ck_opcao_valor CHECK ((natureza = 'pontua' AND valor BETWEEN 0 AND 1)
                                  OR (natureza <> 'pontua' AND valor IS NULL))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Opções de cada pergunta e o valor de maturidade de cada uma.';

-- Fase 2: a recomendação era uma coluna de pergunta. Agora é entidade própria, porque uma
-- melhoria resolve várias perguntas e tem custo, prazo, dificuldade e dependências.
CREATE TABLE recomendacao (
    id_recomendacao     SMALLINT     NOT NULL AUTO_INCREMENT,
    id_versao           SMALLINT     NOT NULL,
    codigo              VARCHAR(40)  NOT NULL,
    id_categoria        SMALLINT     NOT NULL,
    titulo              VARCHAR(120) NOT NULL,
    problema            VARCHAR(400) NOT NULL,
    risco               VARCHAR(600) NOT NULL,
    solucao             VARCHAR(700) NOT NULL,
    porque              VARCHAR(500) NOT NULL,
    beneficios          JSON         NOT NULL,
    impacto             VARCHAR(300) NOT NULL,
    prioridade_base     VARCHAR(8)   NOT NULL,
    dificuldade         VARCHAR(5)   NOT NULL,
    prazo_dias          SMALLINT     NOT NULL,
    requer_especialista BOOLEAN      NOT NULL,
    custo               JSON         NOT NULL COMMENT 'Parâmetros da faixa de custo (inicial e mensal)',
    premissas           VARCHAR(600) NOT NULL,
    dependencias        JSON         NOT NULL COMMENT 'Códigos de recomendações que precisam vir antes',
    gatilho             JSON         NOT NULL COMMENT 'Perguntas e valor máximo que disparam a recomendação',
    CONSTRAINT pk_recomendacao PRIMARY KEY (id_recomendacao),
    CONSTRAINT fk_recomendacao_versao FOREIGN KEY (id_versao) REFERENCES versao_regras (id_versao) ON DELETE RESTRICT,
    CONSTRAINT fk_recomendacao_categoria FOREIGN KEY (id_categoria) REFERENCES categoria (id_categoria) ON DELETE RESTRICT,
    CONSTRAINT uq_recomendacao_codigo UNIQUE (id_versao, codigo),
    CONSTRAINT ck_recomendacao_prioridade CHECK (prioridade_base IN ('critica', 'alta', 'media', 'baixa')),
    CONSTRAINT ck_recomendacao_dificuldade CHECK (dificuldade IN ('baixa', 'media', 'alta')),
    CONSTRAINT ck_recomendacao_prazo CHECK (prazo_dias BETWEEN 1 AND 365),
    CONSTRAINT ck_recomendacao_json CHECK (JSON_TYPE(beneficios) = 'ARRAY' AND JSON_TYPE(dependencias) = 'ARRAY'
                                       AND JSON_TYPE(custo) = 'OBJECT' AND JSON_TYPE(gatilho) = 'OBJECT')
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Catálogo de melhorias, com estimativas de custo parametrizadas.';

-- 3. DIAGNÓSTICO (Fase 2: avaliacao, resposta_avaliacao, resultado_categoria) --------

-- O cálculo saiu do gatilho e foi para o motor da aplicação (pesos, contexto e perguntas
-- condicionais). O banco continua garantindo: nasce rascunho, um rascunho por empresa,
-- concluído é imutável, resultado só junto com a conclusão.
CREATE TABLE diagnostico (
    id_diagnostico      INT          NOT NULL AUTO_INCREMENT,
    id_empresa          INT          NOT NULL,
    id_versao           SMALLINT     NOT NULL,
    id_origem           INT          NULL COMMENT 'Diagnóstico anterior usado como ponto de partida',
    status              VARCHAR(10)  NOT NULL DEFAULT 'rascunho',
    etapa_atual         TINYINT      NOT NULL DEFAULT 1,
    iniciado_em         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    concluido_em        DATETIME     NULL,
    pontuacao           TINYINT      NULL,
    faixa               VARCHAR(30)  NULL,
    nivel_risco         VARCHAR(10)  NULL,
    confianca           VARCHAR(5)   NULL,
    verificavel_pct     TINYINT      NULL,
    orcamento_centavos  BIGINT       NULL,
    resultado           JSON         NULL COMMENT 'Retrato do resultado no momento da conclusão',
    rascunho_empresa    INT GENERATED ALWAYS AS (CASE WHEN status = 'rascunho' THEN id_empresa END) VIRTUAL,
    CONSTRAINT pk_diagnostico PRIMARY KEY (id_diagnostico),
    CONSTRAINT fk_diagnostico_empresa FOREIGN KEY (id_empresa) REFERENCES empresa (id_empresa) ON DELETE RESTRICT,
    CONSTRAINT fk_diagnostico_versao FOREIGN KEY (id_versao) REFERENCES versao_regras (id_versao) ON DELETE RESTRICT,
    CONSTRAINT fk_diagnostico_origem FOREIGN KEY (id_origem) REFERENCES diagnostico (id_diagnostico) ON DELETE RESTRICT,
    CONSTRAINT uq_diagnostico_rascunho UNIQUE (rascunho_empresa),
    CONSTRAINT ck_diagnostico_status CHECK (status IN ('rascunho', 'concluido')),
    CONSTRAINT ck_diagnostico_etapa CHECK (etapa_atual BETWEEN 1 AND 11),
    CONSTRAINT ck_diagnostico_pontuacao CHECK (pontuacao IS NULL OR pontuacao BETWEEN 0 AND 100),
    CONSTRAINT ck_diagnostico_pct CHECK (verificavel_pct IS NULL OR verificavel_pct BETWEEN 0 AND 100),
    CONSTRAINT ck_diagnostico_orcamento CHECK (orcamento_centavos IS NULL OR orcamento_centavos >= 0),
    CONSTRAINT ck_diagnostico_risco CHECK (nivel_risco IS NULL OR nivel_risco IN ('critico', 'alto', 'moderado', 'baixo')),
    CONSTRAINT ck_diagnostico_confianca CHECK (confianca IS NULL OR confianca IN ('alta', 'media', 'baixa')),
    CONSTRAINT ck_diagnostico_estado CHECK (
           (status = 'rascunho'  AND concluido_em IS NULL AND pontuacao IS NULL AND resultado IS NULL)
        OR (status = 'concluido' AND concluido_em IS NOT NULL AND pontuacao IS NOT NULL AND resultado IS NOT NULL
            AND faixa IS NOT NULL AND nivel_risco IS NOT NULL AND confianca IS NOT NULL AND verificavel_pct IS NOT NULL))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Uma medição da empresa: rascunho ou concluída e imutável.';

-- Fase 2 (resposta_avaliacao): a resposta passou a ser JSON, porque há perguntas de
-- múltipla escolha, número e valor. A chave composta continua impedindo duplicidade.
CREATE TABLE resposta (
    id_diagnostico  INT       NOT NULL,
    id_pergunta     SMALLINT  NOT NULL,
    valor           JSON      NOT NULL,
    respondida_em   DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_resposta PRIMARY KEY (id_diagnostico, id_pergunta),
    CONSTRAINT fk_resposta_diagnostico FOREIGN KEY (id_diagnostico) REFERENCES diagnostico (id_diagnostico) ON DELETE RESTRICT,
    CONSTRAINT fk_resposta_pergunta FOREIGN KEY (id_pergunta) REFERENCES pergunta (id_pergunta) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Resposta a uma pergunta em um diagnóstico.';

CREATE TABLE resultado_categoria (
    id_diagnostico   INT       NOT NULL,
    id_categoria     SMALLINT  NOT NULL,
    pontuacao        TINYINT   NULL COMMENT 'Nula quando nenhuma resposta da categoria pôde ser verificada',
    verificavel_pct  TINYINT   NOT NULL,
    CONSTRAINT pk_resultado_categoria PRIMARY KEY (id_diagnostico, id_categoria),
    CONSTRAINT fk_resultado_diagnostico FOREIGN KEY (id_diagnostico) REFERENCES diagnostico (id_diagnostico) ON DELETE RESTRICT,
    CONSTRAINT fk_resultado_categoria FOREIGN KEY (id_categoria) REFERENCES categoria (id_categoria) ON DELETE RESTRICT,
    CONSTRAINT ck_resultado_pontuacao CHECK (pontuacao IS NULL OR pontuacao BETWEEN 0 AND 100),
    CONSTRAINT ck_resultado_pct CHECK (verificavel_pct BETWEEN 0 AND 100)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Pontuação de cada categoria em um diagnóstico concluído.';

-- Plano de ação: acompanha a implementação das recomendações. É editável depois da
-- conclusão porque registra o andamento, não o resultado da medição.
CREATE TABLE plano_item (
    id_plano_item    INT          NOT NULL AUTO_INCREMENT,
    id_diagnostico   INT          NOT NULL,
    id_recomendacao  SMALLINT     NOT NULL,
    selecionado      BOOLEAN      NOT NULL DEFAULT TRUE,
    periodo          VARCHAR(8)   NOT NULL,
    status           VARCHAR(13)  NOT NULL DEFAULT 'pendente',
    observacao       VARCHAR(500) NULL,
    atualizado_em    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_plano_item PRIMARY KEY (id_plano_item),
    CONSTRAINT fk_plano_diagnostico FOREIGN KEY (id_diagnostico) REFERENCES diagnostico (id_diagnostico) ON DELETE RESTRICT,
    CONSTRAINT fk_plano_recomendacao FOREIGN KEY (id_recomendacao) REFERENCES recomendacao (id_recomendacao) ON DELETE RESTRICT,
    CONSTRAINT uq_plano_item UNIQUE (id_diagnostico, id_recomendacao),
    CONSTRAINT ck_plano_periodo CHECK (periodo IN ('imediato', 'curto', 'medio', 'longo')),
    CONSTRAINT ck_plano_status CHECK (status IN ('pendente', 'planejada', 'em_andamento', 'implementada', 'validada'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Cronograma de implementação e status de cada melhoria.';

-- 4. ANÁLISE DE WEBSITES --------------------------------------------------------------

CREATE TABLE analise_site (
    id_analise      INT           NOT NULL AUTO_INCREMENT,
    id_conta        INT           NOT NULL,
    url             VARCHAR(2048) NOT NULL,
    host            VARCHAR(253)  NOT NULL,
    status          VARCHAR(10)   NOT NULL DEFAULT 'fila',
    progresso       TINYINT       NOT NULL DEFAULT 0,
    etapa           VARCHAR(80)   NULL,
    autorizacao_em  DATETIME      NOT NULL COMMENT 'Quando o usuário confirmou ter autorização para avaliar o domínio',
    criada_em       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    iniciada_em     DATETIME      NULL,
    concluida_em    DATETIME      NULL,
    pontuacao       TINYINT       NULL,
    nivel_risco     VARCHAR(10)   NULL,
    resumo          JSON          NULL,
    erro            VARCHAR(300)  NULL,
    CONSTRAINT pk_analise_site PRIMARY KEY (id_analise),
    CONSTRAINT fk_analise_conta FOREIGN KEY (id_conta) REFERENCES conta (id_conta) ON DELETE RESTRICT,
    CONSTRAINT ck_analise_status CHECK (status IN ('fila', 'executando', 'concluida', 'falhou')),
    CONSTRAINT ck_analise_progresso CHECK (progresso BETWEEN 0 AND 100),
    CONSTRAINT ck_analise_url CHECK (url REGEXP '^https?://'),
    CONSTRAINT ck_analise_pontuacao CHECK (pontuacao IS NULL OR pontuacao BETWEEN 0 AND 100),
    CONSTRAINT ck_analise_risco CHECK (nivel_risco IS NULL OR nivel_risco IN ('critico', 'alto', 'moderado', 'baixo')),
    CONSTRAINT ck_analise_conclusao CHECK (status <> 'concluida' OR (concluida_em IS NOT NULL AND pontuacao IS NOT NULL))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Análises públicas e não intrusivas de segurança de websites.';

CREATE TABLE verificacao_site (
    id_verificacao   INT           NOT NULL AUTO_INCREMENT,
    id_analise       INT           NOT NULL,
    grupo            VARCHAR(20)   NOT NULL,
    codigo           VARCHAR(60)   NOT NULL,
    titulo           VARCHAR(200)  NOT NULL,
    resultado        VARCHAR(15)   NOT NULL,
    confirmado       BOOLEAN       NOT NULL DEFAULT FALSE COMMENT 'Problema confirmado x ausência de proteção adicional',
    peso             DECIMAL(4,2)  NOT NULL,
    explicacao       VARCHAR(1000) NOT NULL,
    impacto          VARCHAR(1000) NULL,
    recomendacao     VARCHAR(1000) NULL,
    responsavel      VARCHAR(80)   NULL,
    evidencia        JSON          NOT NULL,
    CONSTRAINT pk_verificacao_site PRIMARY KEY (id_verificacao),
    CONSTRAINT fk_verificacao_analise FOREIGN KEY (id_analise) REFERENCES analise_site (id_analise) ON DELETE CASCADE,
    CONSTRAINT uq_verificacao_codigo UNIQUE (id_analise, codigo),
    CONSTRAINT ck_verificacao_grupo CHECK (grupo IN ('https', 'cabecalhos', 'cookies', 'exposicao', 'conteudo', 'dominio', 'reputacao')),
    CONSTRAINT ck_verificacao_resultado CHECK (resultado IN
        ('critico', 'alto', 'moderado', 'baixo', 'informativo', 'aprovado', 'nao_verificado'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Cada verificação executada em uma análise, com a evidência sanitizada.';

-- 5. ASSISTENTE, RELATÓRIOS, AUDITORIA E CONFIGURAÇÃO ----------------------------------

CREATE TABLE mensagem_assistente (
    id_mensagem  BIGINT       NOT NULL AUTO_INCREMENT,
    id_conta     INT          NOT NULL,
    papel        VARCHAR(10)  NOT NULL,
    conteudo     TEXT         NOT NULL,
    fonte        VARCHAR(6)   NULL,
    criada_em    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_mensagem PRIMARY KEY (id_mensagem),
    CONSTRAINT fk_mensagem_conta FOREIGN KEY (id_conta) REFERENCES conta (id_conta) ON DELETE CASCADE,
    CONSTRAINT ck_mensagem_papel CHECK (papel IN ('usuario', 'assistente')),
    CONSTRAINT ck_mensagem_fonte CHECK (fonte IS NULL OR fonte IN ('ia', 'regras'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Histórico da conversa com o assistente.';

CREATE TABLE relatorio_gerado (
    id_relatorio   INT          NOT NULL AUTO_INCREMENT,
    id_conta       INT          NOT NULL,
    tipo           VARCHAR(12)  NOT NULL,
    id_referencia  INT          NOT NULL,
    versao         VARCHAR(9)   NOT NULL,
    gerado_em      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_relatorio PRIMARY KEY (id_relatorio),
    CONSTRAINT fk_relatorio_conta FOREIGN KEY (id_conta) REFERENCES conta (id_conta) ON DELETE CASCADE,
    CONSTRAINT ck_relatorio_tipo CHECK (tipo IN ('diagnostico', 'site')),
    CONSTRAINT ck_relatorio_versao CHECK (versao IN ('executiva', 'tecnica'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Registro dos relatórios PDF gerados (o arquivo é gerado sob demanda).';

-- Trilha de auditoria: só aceita inserção (gatilhos abaixo barram alteração e exclusão).
CREATE TABLE auditoria (
    id_auditoria   BIGINT       NOT NULL AUTO_INCREMENT,
    id_conta_ator  INT          NULL,
    acao           VARCHAR(60)  NOT NULL,
    alvo_tipo      VARCHAR(30)  NULL,
    alvo_id        INT          NULL,
    justificativa  VARCHAR(500) NULL,
    detalhe        JSON         NULL,
    ip             VARCHAR(45)  NULL,
    criado_em      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_auditoria PRIMARY KEY (id_auditoria),
    CONSTRAINT ck_auditoria_acao CHECK (CHAR_LENGTH(TRIM(acao)) > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Registro de atividades administrativas e de segurança.';

CREATE TABLE log_erro (
    id_log     BIGINT       NOT NULL AUTO_INCREMENT,
    origem     VARCHAR(60)  NOT NULL,
    mensagem   VARCHAR(500) NOT NULL,
    detalhe    TEXT         NULL,
    criado_em  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_log_erro PRIMARY KEY (id_log)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Erros da aplicação, sem dados pessoais.';

CREATE TABLE configuracao (
    chave          VARCHAR(60)  NOT NULL,
    valor          JSON         NOT NULL,
    descricao      VARCHAR(300) NOT NULL,
    atualizado_em  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_configuracao PRIMARY KEY (chave)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  COMMENT = 'Funcionalidades e parâmetros da plataforma.';

CREATE INDEX ix_sessao_expira ON sessao (expira_em);
CREATE INDEX ix_diagnostico_empresa ON diagnostico (id_empresa, status, concluido_em);
CREATE INDEX ix_analise_conta ON analise_site (id_conta, criada_em);
CREATE INDEX ix_auditoria_data ON auditoria (criado_em);
CREATE INDEX ix_mensagem_conta ON mensagem_assistente (id_conta, criada_em);

-- 6. REGRAS NO BANCO (procedures e gatilhos) -------------------------------------------
DELIMITER //

-- Fase 2 (RN09): diagnóstico concluído não aceita alterações. FOR SHARE espera uma
-- conclusão em andamento terminar. A exclusão de dados a pedido do titular (LGPD) passa
-- por sp_excluir_dados_conta, que liga @sg_exclusao_conta durante a operação.
CREATE PROCEDURE sp_exigir_diagnostico_aberto(IN p_id INT)
BEGIN
    DECLARE v_status VARCHAR(10);
    SELECT status INTO v_status FROM diagnostico WHERE id_diagnostico = p_id FOR SHARE;
    IF v_status = 'concluido' AND @sg_exclusao_conta IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O diagnóstico está concluído e não aceita alterações (RN09).';
    END IF;
END//

-- Versão publicada não muda: os resultados antigos continuam reproduzíveis.
CREATE TRIGGER trg_versao_atualizar BEFORE UPDATE ON versao_regras
FOR EACH ROW
BEGIN
    IF OLD.status = 'arquivada' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Versão arquivada não pode ser alterada.';
    END IF;
    IF OLD.status = 'publicada' AND NEW.status <> 'arquivada' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Versão publicada só pode ser arquivada.';
    END IF;
    IF NEW.numero <> OLD.numero THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O número da versão não pode ser alterado.';
    END IF;
END//

CREATE TRIGGER trg_versao_excluir BEFORE DELETE ON versao_regras
FOR EACH ROW
BEGIN
    IF OLD.status <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Só versões em rascunho podem ser excluídas.';
    END IF;
END//

-- Uma pergunta, opção, categoria ou recomendação só muda enquanto a versão é rascunho.
CREATE TRIGGER trg_categoria_atualizar BEFORE UPDATE ON categoria FOR EACH ROW
BEGIN
    IF (SELECT status FROM versao_regras WHERE id_versao = OLD.id_versao) <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Categoria de versão publicada não pode ser alterada.';
    END IF;
END//

CREATE TRIGGER trg_categoria_inserir BEFORE INSERT ON categoria FOR EACH ROW
BEGIN
    IF (SELECT status FROM versao_regras WHERE id_versao = NEW.id_versao) <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Só é possível incluir categorias em versão rascunho.';
    END IF;
END//

CREATE TRIGGER trg_pergunta_inserir BEFORE INSERT ON pergunta FOR EACH ROW
BEGIN
    IF (SELECT status FROM versao_regras WHERE id_versao = NEW.id_versao) <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Só é possível incluir perguntas em versão rascunho.';
    END IF;
    IF NEW.id_categoria IS NOT NULL
       AND (SELECT id_versao FROM categoria WHERE id_categoria = NEW.id_categoria) <> NEW.id_versao THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A categoria da pergunta é de outra versão.';
    END IF;
END//

CREATE TRIGGER trg_pergunta_atualizar BEFORE UPDATE ON pergunta FOR EACH ROW
BEGIN
    IF (SELECT status FROM versao_regras WHERE id_versao = OLD.id_versao) <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Pergunta de versão publicada não pode ser alterada.';
    END IF;
END//

CREATE TRIGGER trg_opcao_inserir BEFORE INSERT ON opcao FOR EACH ROW
BEGIN
    IF (SELECT v.status FROM pergunta p JOIN versao_regras v ON v.id_versao = p.id_versao
         WHERE p.id_pergunta = NEW.id_pergunta) <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Só é possível incluir opções em versão rascunho.';
    END IF;
END//

CREATE TRIGGER trg_opcao_atualizar BEFORE UPDATE ON opcao FOR EACH ROW
BEGIN
    IF (SELECT v.status FROM pergunta p JOIN versao_regras v ON v.id_versao = p.id_versao
         WHERE p.id_pergunta = OLD.id_pergunta) <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Opção de versão publicada não pode ser alterada.';
    END IF;
END//

CREATE TRIGGER trg_recomendacao_inserir BEFORE INSERT ON recomendacao FOR EACH ROW
BEGIN
    IF (SELECT status FROM versao_regras WHERE id_versao = NEW.id_versao) <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Só é possível incluir recomendações em versão rascunho.';
    END IF;
END//

CREATE TRIGGER trg_recomendacao_atualizar BEFORE UPDATE ON recomendacao FOR EACH ROW
BEGIN
    IF (SELECT status FROM versao_regras WHERE id_versao = OLD.id_versao) <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Recomendação de versão publicada não pode ser alterada.';
    END IF;
END//

-- Fase 2: toda avaliação nasce como rascunho e usa a versão vigente das regras.
CREATE TRIGGER trg_diagnostico_inserir BEFORE INSERT ON diagnostico FOR EACH ROW
BEGIN
    IF NEW.status <> 'rascunho' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Todo diagnóstico nasce como rascunho.';
    END IF;
    IF (SELECT status FROM versao_regras WHERE id_versao = NEW.id_versao) <> 'publicada' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O diagnóstico deve usar a versão vigente das regras.';
    END IF;
    IF NEW.id_origem IS NOT NULL AND (SELECT status FROM diagnostico WHERE id_diagnostico = NEW.id_origem) <> 'concluido' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Só um diagnóstico concluído pode servir de ponto de partida.';
    END IF;
END//

-- Fase 2 (RN03 + RN09): conclusão exige respostas e resultado; concluído é imutável.
CREATE TRIGGER trg_diagnostico_atualizar BEFORE UPDATE ON diagnostico FOR EACH ROW
BEGIN
    IF OLD.status = 'concluido' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O diagnóstico já está concluído e não pode ser editado (RN09).';
    END IF;
    IF NEW.id_empresa <> OLD.id_empresa OR NEW.id_versao <> OLD.id_versao OR NEW.iniciado_em <> OLD.iniciado_em THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Empresa, versão e início identificam o diagnóstico e não mudam.';
    END IF;
    IF NEW.status = 'concluido' THEN
        IF NEW.concluido_em > NOW() THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A data de conclusão não pode ser futura.';
        END IF;
        IF (SELECT COUNT(*) FROM resposta WHERE id_diagnostico = OLD.id_diagnostico) = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Não é possível concluir um diagnóstico sem respostas (RN03).';
        END IF;
    END IF;
END//

CREATE TRIGGER trg_diagnostico_excluir BEFORE DELETE ON diagnostico FOR EACH ROW
BEGIN
    IF OLD.status = 'concluido' AND @sg_exclusao_conta IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O diagnóstico está concluído e não pode ser excluído (RN09).';
    END IF;
END//

-- A resposta tem de ser de uma pergunta da mesma versão do diagnóstico.
CREATE TRIGGER trg_resposta_inserir BEFORE INSERT ON resposta FOR EACH ROW
BEGIN
    CALL sp_exigir_diagnostico_aberto(NEW.id_diagnostico);
    IF (SELECT id_versao FROM pergunta WHERE id_pergunta = NEW.id_pergunta)
       <> (SELECT id_versao FROM diagnostico WHERE id_diagnostico = NEW.id_diagnostico) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A pergunta não pertence à versão das regras do diagnóstico.';
    END IF;
END//

CREATE TRIGGER trg_resposta_atualizar BEFORE UPDATE ON resposta FOR EACH ROW
BEGIN
    IF NEW.id_diagnostico <> OLD.id_diagnostico OR NEW.id_pergunta <> OLD.id_pergunta THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Uma resposta não pode ser movida.';
    END IF;
    CALL sp_exigir_diagnostico_aberto(OLD.id_diagnostico);
END//

CREATE TRIGGER trg_resposta_excluir BEFORE DELETE ON resposta FOR EACH ROW
BEGIN
    CALL sp_exigir_diagnostico_aberto(OLD.id_diagnostico);
END//

CREATE TRIGGER trg_resultado_inserir BEFORE INSERT ON resultado_categoria FOR EACH ROW
BEGIN
    CALL sp_exigir_diagnostico_aberto(NEW.id_diagnostico);
END//

CREATE TRIGGER trg_resultado_atualizar BEFORE UPDATE ON resultado_categoria FOR EACH ROW
BEGIN
    CALL sp_exigir_diagnostico_aberto(OLD.id_diagnostico);
END//

CREATE TRIGGER trg_resultado_excluir BEFORE DELETE ON resultado_categoria FOR EACH ROW
BEGIN
    CALL sp_exigir_diagnostico_aberto(OLD.id_diagnostico);
END//

-- O plano de ação só existe para diagnóstico concluído e para recomendação da mesma versão.
CREATE TRIGGER trg_plano_inserir BEFORE INSERT ON plano_item FOR EACH ROW
BEGIN
    IF (SELECT status FROM diagnostico WHERE id_diagnostico = NEW.id_diagnostico) <> 'concluido' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O plano de ação só existe para diagnóstico concluído.';
    END IF;
    IF (SELECT id_versao FROM recomendacao WHERE id_recomendacao = NEW.id_recomendacao)
       <> (SELECT id_versao FROM diagnostico WHERE id_diagnostico = NEW.id_diagnostico) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A recomendação não pertence à versão das regras do diagnóstico.';
    END IF;
END//

-- Status só avança por etapas válidas: validada exige implementada antes.
CREATE TRIGGER trg_plano_atualizar BEFORE UPDATE ON plano_item FOR EACH ROW
BEGIN
    IF NEW.id_diagnostico <> OLD.id_diagnostico OR NEW.id_recomendacao <> OLD.id_recomendacao THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O item do plano não pode trocar de diagnóstico ou de recomendação.';
    END IF;
    IF NEW.status = 'validada' AND OLD.status NOT IN ('implementada', 'validada') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Uma melhoria só pode ser validada depois de implementada.';
    END IF;
END//

-- A análise concluída não muda de resultado.
CREATE TRIGGER trg_analise_atualizar BEFORE UPDATE ON analise_site FOR EACH ROW
BEGIN
    IF OLD.status IN ('concluida', 'falhou') AND @sg_exclusao_conta IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Análise finalizada não pode ser alterada.';
    END IF;
END//

-- Auditoria é somente inserção.
CREATE TRIGGER trg_auditoria_atualizar BEFORE UPDATE ON auditoria FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Registros de auditoria não podem ser alterados.';
END//

CREATE TRIGGER trg_auditoria_excluir BEFORE DELETE ON auditoria FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Registros de auditoria não podem ser excluídos.';
END//

-- LGPD: exclusão dos dados da conta a pedido do titular. Libera a imutabilidade somente
-- durante a operação, apaga os dados e mantém só a linha anonimizada da conta, que a
-- auditoria referencia.
CREATE PROCEDURE sp_excluir_dados_conta(IN p_id_conta INT)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        SET @sg_exclusao_conta = NULL;
        ROLLBACK;
        RESIGNAL;
    END;
    START TRANSACTION;
    SET @sg_exclusao_conta = p_id_conta;
    DELETE pi FROM plano_item pi JOIN diagnostico d ON d.id_diagnostico = pi.id_diagnostico
      JOIN empresa e ON e.id_empresa = d.id_empresa WHERE e.id_conta = p_id_conta;
    DELETE r FROM resultado_categoria r JOIN diagnostico d ON d.id_diagnostico = r.id_diagnostico
      JOIN empresa e ON e.id_empresa = d.id_empresa WHERE e.id_conta = p_id_conta;
    DELETE r FROM resposta r JOIN diagnostico d ON d.id_diagnostico = r.id_diagnostico
      JOIN empresa e ON e.id_empresa = d.id_empresa WHERE e.id_conta = p_id_conta;
    -- Um diagnóstico sempre é criado depois da sua origem, então apagar do maior id para o
    -- menor nunca encontra uma origem ainda referenciada.
    SET @sg_proximo = (SELECT MAX(d.id_diagnostico) FROM diagnostico d
                         JOIN empresa e ON e.id_empresa = d.id_empresa WHERE e.id_conta = p_id_conta);
    WHILE @sg_proximo IS NOT NULL DO
        DELETE FROM diagnostico WHERE id_diagnostico = @sg_proximo;
        SET @sg_proximo = (SELECT MAX(d.id_diagnostico) FROM diagnostico d
                             JOIN empresa e ON e.id_empresa = d.id_empresa WHERE e.id_conta = p_id_conta);
    END WHILE;
    DELETE FROM empresa WHERE id_conta = p_id_conta;
    DELETE FROM analise_site WHERE id_conta = p_id_conta;
    DELETE FROM mensagem_assistente WHERE id_conta = p_id_conta;
    DELETE FROM relatorio_gerado WHERE id_conta = p_id_conta;
    DELETE FROM sessao WHERE id_conta = p_id_conta;
    UPDATE conta
       SET nome = 'Conta excluída',
           email = CONCAT('excluida-', id_conta, '@removido.invalid'),
           senha_hash = CONCAT('$removido$', REPEAT('x', 60)),
           totp_segredo = NULL, totp_ativo = FALSE, ativo = FALSE
     WHERE id_conta = p_id_conta;
    SET @sg_exclusao_conta = NULL;
    COMMIT;
END//

-- RNF09: retenção. Remove sessões vencidas e análises de site mais antigas que o prazo.
CREATE PROCEDURE sp_aplicar_retencao(IN p_dias_analise INT)
BEGIN
    DELETE FROM sessao WHERE expira_em < NOW();
    DELETE FROM analise_site WHERE criada_em < NOW() - INTERVAL p_dias_analise DAY;
END//

-- Fase 2 (RF12): comparação entre dois diagnósticos concluídos da mesma empresa. As
-- categorias são casadas pelo código, porque podem vir de versões diferentes das regras.
CREATE PROCEDURE sp_comparar_diagnosticos(IN p_id_a INT, IN p_id_b INT)
BEGIN
    DECLARE v_concluidos INT;
    DECLARE v_empresas INT;
    DECLARE v_antes INT;
    DECLARE v_depois INT;
    IF p_id_a = p_id_b THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Escolha dois diagnósticos diferentes.';
    END IF;
    SELECT COUNT(*), COUNT(DISTINCT id_empresa) INTO v_concluidos, v_empresas
      FROM diagnostico WHERE id_diagnostico IN (p_id_a, p_id_b) AND status = 'concluido';
    IF v_concluidos <> 2 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Os dois diagnósticos precisam existir e estar concluídos.';
    END IF;
    IF v_empresas <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Os diagnósticos precisam ser da mesma empresa.';
    END IF;
    SELECT id_diagnostico INTO v_antes FROM diagnostico
     WHERE id_diagnostico IN (p_id_a, p_id_b) ORDER BY concluido_em, id_diagnostico LIMIT 1;
    SET v_depois = IF(v_antes = p_id_a, p_id_b, p_id_a);

    SELECT t.codigo, t.item, t.anterior, t.atual, t.atual - t.anterior AS variacao
      FROM (SELECT 0 AS ordem, 'geral' AS codigo, 'Geral' AS item, x.pontuacao AS anterior, y.pontuacao AS atual
              FROM diagnostico x, diagnostico y
             WHERE x.id_diagnostico = v_antes AND y.id_diagnostico = v_depois
            UNION ALL
            SELECT cb.ordem, cb.codigo, cb.nome, ra.pontuacao, rb.pontuacao
              FROM resultado_categoria rb
              JOIN categoria cb ON cb.id_categoria = rb.id_categoria
              LEFT JOIN (resultado_categoria ra JOIN categoria ca ON ca.id_categoria = ra.id_categoria)
                     ON ra.id_diagnostico = v_antes AND ca.codigo = cb.codigo
             WHERE rb.id_diagnostico = v_depois) t
     ORDER BY t.ordem;
END//

DELIMITER ;

-- 7. VIEWS ------------------------------------------------------------------------------

-- Fase 2 (vw_avaliacao_concluida): histórico com id_conta para o filtro por responsável.
CREATE VIEW vw_diagnostico_concluido AS
SELECT d.id_diagnostico, d.id_empresa, e.id_conta, e.nome AS empresa, e.demonstracao,
       d.id_versao, v.numero AS versao_regras, d.iniciado_em, d.concluido_em,
       d.pontuacao, d.faixa, d.nivel_risco, d.confianca, d.verificavel_pct, d.orcamento_centavos
  FROM diagnostico d
  JOIN empresa e ON e.id_empresa = d.id_empresa
  JOIN versao_regras v ON v.id_versao = d.id_versao
 WHERE d.status = 'concluido';

-- Acompanhamento do plano por empresa (Plano de ação e Evolução).
CREATE VIEW vw_plano_acompanhamento AS
SELECT e.id_conta, e.id_empresa, d.id_diagnostico, pi.id_plano_item, r.codigo, r.titulo,
       c.nome AS categoria, pi.periodo, pi.status, pi.selecionado, pi.atualizado_em
  FROM plano_item pi
  JOIN diagnostico d ON d.id_diagnostico = pi.id_diagnostico
  JOIN empresa e ON e.id_empresa = d.id_empresa
  JOIN recomendacao r ON r.id_recomendacao = pi.id_recomendacao
  JOIN categoria c ON c.id_categoria = r.id_categoria;
