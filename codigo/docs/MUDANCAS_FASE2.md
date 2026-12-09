# Evolução do banco: da Fase 2 para a Fase 3

A Fase 3 parte do modelo MySQL da Fase 2 (9 tabelas) e chega a 19 tabelas. A evolução foi feita como v2 do mesmo modelo: as regras de negócio da Fase 2 continuam no banco (RN09, imutabilidade de concluídos, um rascunho por empresa), e as tabelas novas atendem ao que a plataforma passou a fazer.

## Tabelas mantidas ou renomeadas

| Fase 2 | Fase 3 | O que mudou |
|---|---|---|
| `conta` | `conta` | Ganhou papel (usuário/admin), 2FA (segredo cifrado), ativo, demonstração e último acesso |
| `empresa` | `empresa` | Ganhou marcação de demonstração. Uma conta continua podendo ter várias empresas |
| `categoria` | `categoria` | Passou a pertencer a uma versão das regras, com peso e ícone |
| `pergunta` | `pergunta` | Ganhou etapa, tipo, condição de exibição (JSON), termo com ajuda, peso, multiplicador de contexto e obrigatoriedade |
| `opcao_resposta` | `opcao` | Ganhou natureza (pontua, não sei, não se aplica, informativa) e opção exclusiva |
| `avaliacao` | `diagnostico` | Ganhou status, versão das regras usada, pontuação, nível de risco, confiança e o retrato do resultado (JSON). A regra de um único rascunho por empresa continua, agora com coluna gerada |
| `resposta_avaliacao` | `resposta` | Aceita múltipla escolha, texto e número |
| `resultado_categoria` | `resultado_categoria` | Ganhou a parcela verificável de cada categoria |
| `faixa_classificacao` | (removida) | As cinco faixas ficaram fixas no motor (`src/lib/motor/avaliacao.ts`), porque pontuação e faixa precisam mudar juntas e são testadas juntas |

## Tabelas novas

| Tabela | Para quê |
|---|---|
| `versao_regras` | Regras versionadas: só uma vigente por vez. Uma versão publicada não muda, então resultados antigos continuam reproduzíveis |
| `recomendacao` | Catálogo de melhorias, com gatilho, dependências, custo em faixas e premissas |
| `plano_item` | Plano de ação: recomendação, período, status e seleção do simulador |
| `sessao` | Sessões com hash do token, expiração e estado do segundo fator |
| `analise_site` / `verificacao_site` | Análises de website, com registro da autorização confirmada e o resultado de cada verificação |
| `mensagem_assistente` | Histórico do assistente, com a fonte da resposta (IA ou regras) |
| `relatorio_gerado` | Registro dos PDFs gerados |
| `auditoria` | Ações de segurança e de administração. É só de inclusão |
| `log_erro` | Erros da aplicação, sem dados pessoais |
| `configuracao` | Feature flags e parâmetros do administrador |

## Regras no banco (gatilhos e procedimentos)

- **Versões publicadas e arquivadas** não mudam. Categorias, perguntas, opções e recomendações só mudam em rascunho.
- **Diagnóstico concluído** não aceita alteração de respostas nem de resultados (RN09 da Fase 2). A exceção é a exclusão a pedido do titular.
- **Plano de ação**: uma melhoria só chega a "Validada" depois de "Implementada".
- **Auditoria**: não aceita UPDATE nem DELETE.
- **Procedimentos**:
  - `sp_comparar_diagnosticos`: comparação entre diagnósticos, casando categorias pelo código.
  - `sp_excluir_dados_conta`: exclusão de dados (LGPD).
  - `sp_aplicar_retencao`: retenção.
- **Visões** `vw_diagnostico_concluido` e `vw_plano_acompanhamento`: consultas de relatório.
