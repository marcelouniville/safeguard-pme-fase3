# SafeGuard PME: plataforma de consultoria em infraestrutura de TI e cibersegurança

Fase 3 do trabalho SafeGuard PME. Aplicação web completa que faz o diagnóstico de maturidade de TI e segurança de pequenas e médias empresas, mostra os riscos em linguagem simples, recomenda melhorias com faixas de custo estimadas, monta o plano de ação e analisa de forma passiva a configuração de segurança pública de um website.

> A metodologia se inspira no NIST Cybersecurity Framework e nos CIS Controls, mas **não é certificação nem auditoria**. Os custos são faixas de referência com premissas, sem preço de fornecedor.

## Funcionalidades

| Área | O que faz |
|---|---|
| Diagnóstico empresarial | 10 etapas, perguntas adaptativas (aparecem conforme as respostas), salvamento automático, ajuda "O que significa isso?" e opção "Não sei informar", que reduz a confiança do resultado e não a pontuação |
| Resultado | Pontuação de 0 a 100 em cinco faixas (crítica, baixa, moderada, boa, avançada), 9 categorias, medidor, radar, barras, matriz de risco, linha do tempo e a seção "O que identificamos na sua empresa" |
| Recomendações | Problema, risco, solução, por que fazer, benefícios, impacto, prioridade, dificuldade, prazo, necessidade de especialista, custo inicial e mensal (faixas) e premissas |
| Plano de investimento | Três cenários (Proteção essencial, Melhor custo-benefício, Proteção avançada) e simulador por valor, com a pontuação projetada separada da atual |
| Plano de ação | Linha do tempo (imediato, curto, médio e longo prazo) com status Pendente, Planejada, Em andamento, Implementada e Validada |
| Evolução | Histórico, comparação entre diagnósticos e novo diagnóstico pré-preenchido a partir do anterior |
| Análise de websites | Só com autorização confirmada. Verifica HTTPS e TLS, cabeçalhos de segurança, cookies, arquivos expostos, SPF, DMARC, DKIM e CAA. Mostra o progresso real, separa problema confirmado de proteção ausente e oferece dois modos de leitura (simples e técnico) |
| Assistente | Responde dúvidas com base no diagnóstico. Usa a API do Claude se houver chave; sem chave, responde por regras e a tela avisa |
| Relatórios | PDF executivo e PDF técnico |
| Conta | Várias empresas por conta, 2FA (TOTP), troca de senha, encerrar sessões, exportar dados (JSON) e excluir conta |
| Administração | Métricas agregadas, usuários e permissões, empresas (acesso aos dados só com justificativa auditada), versões das regras (pesos, prioridades e custos), funcionalidades (feature flags), integrações, auditoria e erros |

## Requisitos

- Node.js 22 ou superior (testado no 24)
- MySQL 8.4

## Como rodar

```powershell
npm install
Copy-Item .env.example .env
```

Preencha o `.env`:

- **`APP_ENC_KEY`**: 32 bytes em base64. Gere com:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  ```
- **`APP_URL`**: endereço onde a aplicação vai rodar. É usado na conferência de origem contra CSRF.
- **`ADMIN_PASSWORD`** e **`DEMO_PASSWORD`**: senhas das contas criadas pela carga inicial. Se ficarem em branco, a carga gera senhas e mostra uma única vez.

Crie o banco (ele precisa existir com o nome de `DB_NAME`), aplique o schema e a carga inicial:

```powershell
npm run db:reset
```

Inicie a aplicação:

```powershell
npm run dev
```

Abra o endereço de `APP_URL`. Para produção, use `npm run build` e depois `npm start`.

### Contas criadas pela carga

| Conta | Para quê |
|---|---|
| `admin@safeguard.local` | Administração da plataforma |
| `demo@safeguard.local` | Empresa fictícia "Clínica Exemplo", com dois diagnósticos (27 e 41 pontos), plano de ação em andamento e evolução. Todas as telas mostram o selo **Dados de demonstração** |

### Acesso sem login (padrão)

Com `ACESSO_LIVRE=true` (o padrão), não há tela de login: o botão **Abrir plataforma** e qualquer endereço do painel entram direto na conta de demonstração. Todos os visitantes compartilham essa conta; `npm run db:reset` restaura os dados originais. A administração continua exigindo login (em `/entrar`), e a conta de demonstração não tem acesso a ela. Para voltar a exigir login e cadastro, use `ACESSO_LIVRE=false`.

### Assistente com IA (opcional)

Coloque uma chave em `ANTHROPIC_API_KEY`. O modelo padrão é `claude-opus-5-5` e pode ser trocado em `ANTHROPIC_MODEL`. A chave fica só no servidor.

Sem chave, o assistente responde por regras: prioridades, principal risco, melhorias sem custo, investimento, o que encaminhar ao responsável de TI e um glossário. A tela diz que está nesse modo.

### Reputação de domínio (opcional)

Coloque uma chave do Google Safe Browsing em `SAFE_BROWSING_API_KEY`. Sem ela, a verificação de reputação aparece como **Não verificado**. A plataforma nunca simula esse resultado.

## Testes

```powershell
npm test
npm run test:integracao
```

- **`npm test`** roda 75 testes unitários (Vitest): motor de pontuação, condições das perguntas, cenários de investimento, proteção contra SSRF, verificações do analisador e DKIM.
- **`npm run test:integracao`** roda 43 verificações ponta a ponta contra o servidor em execução. Precisa da aplicação rodando e do `.env`, porque usa o banco local para promover a conta de teste a administrador. Ele cobre:
  - cadastro, CSRF e isolamento entre contas;
  - 2FA, exportação e exclusão de conta;
  - assistente;
  - feature flags e acesso justificado;
  - auditoria imutável;
  - regras versionadas;
  - desativação de conta.

  O endereço padrão é `APP_URL`. Para testar outro: `node --env-file=.env scripts/teste-integracao.mjs http://localhost:3100`.

## Estrutura

```
db/schema.sql          banco: 19 tabelas, gatilhos de regra de negócio, procedimentos e visões
db/seed.ts             versão 1 das regras, conta administrativa e demonstração
src/lib/catalogo/      perguntas, categorias e recomendações da versão inicial
src/lib/motor/         pontuação, confiança, priorização, custos e cenários (puro, testável)
src/server/            acesso ao banco, sessão, segurança, scanner, PDF, assistente, administração
src/app/               páginas (App Router) e rotas /api
src/components/        interface (painel, gráficos, questionário, administração)
tests/                 testes unitários
scripts/               aplicação do schema e teste de integração
```

## Segurança da plataforma

- **Senhas**: argon2id e política de força. **2FA**: TOTP, com o segredo cifrado em AES-256-GCM.
- **Sessão**: token opaco em cookie `HttpOnly`, `SameSite=Lax` e `Secure` em produção. No banco fica só o hash do token. A sessão expira e é revogada no logout, na troca de senha e na desativação da conta.
- **CSRF**: conferência do cabeçalho `Origin` em toda rota que altera dados.
- **Injeção**: consultas sempre parametrizadas e validação de entrada com zod.
- **XSS**: React escapa a saída e há uma CSP com nonce.
- **Cabeçalhos**: HSTS em produção, `X-Frame-Options`, `nosniff`, `Referrer-Policy` e `Permissions-Policy`. As rotas `/api` não vão para cache.
- **Limites de taxa**: em login, cadastro, 2FA, análises de site, assistente e acesso administrativo.
- **Isolamento por conta**: toda consulta filtra pelo dono, e o acesso ao registro de outra conta responde 404.
- **RBAC**: usuário e administrador. O administrador vê só números agregados, e o acesso aos dados de uma empresa exige motivo registrado em auditoria.
- **Auditoria imutável**: gatilhos do banco recusam alteração e exclusão. O log de erros não guarda corpo de requisição, senha nem token.
- **Retenção e exclusão**: prazo configurável para análises de site, exportação dos dados e exclusão da conta a pedido do titular.
- **Analisador de websites**: exige autorização confirmada. Bloqueia IP privado, loopback e metadados de nuvem, e fixa a conexão no IP validado, o que barra SSRF e DNS rebinding. Há limite de requisições, tempo e tamanho. Ele nunca faz login, força bruta, exploração de falhas, varredura de portas nem nada que altere dados.
- **Conteúdo de site e assistente**: o conteúdo do site é tratado como dado não confiável. O assistente recebe do site apenas os códigos das verificações traduzidos pela própria plataforma, e o prompt instrui o modelo a ignorar comandos nos dados.

## Limitações conhecidas

- **Limite de taxa** fica em memória: reinicia com o servidor e não é compartilhado entre instâncias. Em produção com várias instâncias, troque por Redis ou equivalente.
- **E-mail**: não há envio. Recuperação de senha e avisos ficam fora desta versão, e a tela de integrações informa isso.
- **Análise de sites** roda no próprio processo do servidor. Em produção, o ideal é uma fila dedicada.
