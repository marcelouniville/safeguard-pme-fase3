// Gera o documento da Fase 3 (HTML + PDF A4) no padrão visual das Fases 1 e 2.
// Uso (na pasta documento): node monta-documento.mjs
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("C:/tmp/safeguard-fase2/validador/node_modules/playwright-core");

const D = new URL("./", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tabela = (cab, linhas, cls = "") => `<table class="${cls}"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const fig = (arq, legenda) => `<figure class="print"><img src="prints/${arq}.png"><figcaption>${legenda}</figcaption></figure>`;
const SECOES = [
  "Equipe e entrega", "Arquitetura da solução", "Jornada do usuário", "Diagnóstico e pontuação", "Recomendações, investimento e plano",
  "Analisador de websites", "Assistente, relatórios e administração", "Segurança da plataforma", "Banco de dados (v2)", "Testes e validação", "Limitações e próximos passos",
];
const n2 = (i) => String(i + 1).padStart(2, "0");
const sec = (i, lead, corpo) => `<div class="sec s${n2(i)}"><div class="num">${n2(i)}</div><h2>${SECOES[i]}</h2><div class="lead">${lead}</div>${corpo}</div>`;

const arquitetura = `<svg viewBox="0 0 760 330" xmlns="http://www.w3.org/2000/svg" font-family="DejaVu Sans, Segoe UI, sans-serif">
<defs><marker id="s" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#52677b"/></marker></defs>
<rect x="10" y="125" width="120" height="70" rx="6" fill="#f2f7fa" stroke="#d9e3ea"/><text x="70" y="155" text-anchor="middle" font-size="12" font-weight="700" fill="#12253b">Navegador</text><text x="70" y="173" text-anchor="middle" font-size="9.5" fill="#52677b">React 19 · tema claro/escuro</text>
<rect x="175" y="20" width="370" height="290" rx="8" fill="#fff" stroke="#145e8d" stroke-width="1.5"/><text x="190" y="42" font-size="12" font-weight="700" fill="#145e8d">Servidor Next.js 16 (Node 24)</text>
<rect x="190" y="55" width="160" height="56" rx="5" fill="#e5f5f3"/><text x="270" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="#12253b">Proxy + páginas</text><text x="270" y="95" text-anchor="middle" font-size="9" fill="#52677b">CSP com nonce, sessão</text>
<rect x="370" y="55" width="160" height="56" rx="5" fill="#e5f5f3"/><text x="450" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="#12253b">Rotas /api</text><text x="450" y="95" text-anchor="middle" font-size="9" fill="#52677b">CSRF, zod, limites, RBAC</text>
<rect x="190" y="128" width="105" height="70" rx="5" fill="#f2f7fa" stroke="#d9e3ea"/><text x="242" y="155" text-anchor="middle" font-size="10" font-weight="700" fill="#12253b">Motor</text><text x="242" y="171" text-anchor="middle" font-size="8.5" fill="#52677b">pontuação, custos,</text><text x="242" y="183" text-anchor="middle" font-size="8.5" fill="#52677b">cenários</text>
<rect x="308" y="128" width="105" height="70" rx="5" fill="#f2f7fa" stroke="#d9e3ea"/><text x="360" y="155" text-anchor="middle" font-size="10" font-weight="700" fill="#12253b">Scanner</text><text x="360" y="171" text-anchor="middle" font-size="8.5" fill="#52677b">passivo, anti-SSRF,</text><text x="360" y="183" text-anchor="middle" font-size="8.5" fill="#52677b">fila com progresso</text>
<rect x="426" y="128" width="105" height="70" rx="5" fill="#f2f7fa" stroke="#d9e3ea"/><text x="478" y="155" text-anchor="middle" font-size="10" font-weight="700" fill="#12253b">Assistente</text><text x="478" y="171" text-anchor="middle" font-size="8.5" fill="#52677b">regras ou Claude,</text><text x="478" y="183" text-anchor="middle" font-size="8.5" fill="#52677b">só com dados próprios</text>
<rect x="190" y="215" width="160" height="50" rx="5" fill="#f2f7fa" stroke="#d9e3ea"/><text x="270" y="237" text-anchor="middle" font-size="10" font-weight="700" fill="#12253b">Relatórios PDF</text><text x="270" y="252" text-anchor="middle" font-size="8.5" fill="#52677b">executivo e técnico</text>
<rect x="370" y="215" width="160" height="50" rx="5" fill="#f2f7fa" stroke="#d9e3ea"/><text x="450" y="237" text-anchor="middle" font-size="10" font-weight="700" fill="#12253b">Administração</text><text x="450" y="252" text-anchor="middle" font-size="8.5" fill="#52677b">regras versionadas, flags</text>
<text x="360" y="295" text-anchor="middle" font-size="8.5" fill="#52677b">Toda consulta parametrizada e filtrada pelo dono (id_conta)</text>
<rect x="595" y="20" width="155" height="95" rx="6" fill="#12253b"/><text x="672" y="52" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">MySQL 8.4</text><text x="672" y="72" text-anchor="middle" font-size="9" fill="#bbd5df">19 tabelas, gatilhos,</text><text x="672" y="86" text-anchor="middle" font-size="9" fill="#bbd5df">procedimentos, visões</text>
<rect x="595" y="140" width="155" height="50" rx="6" fill="#fff" stroke="#d9e3ea" stroke-dasharray="4 3"/><text x="672" y="162" text-anchor="middle" font-size="10" font-weight="700" fill="#12253b">Site analisado</text><text x="672" y="177" text-anchor="middle" font-size="8.5" fill="#52677b">HTTPS e DNS públicos</text>
<rect x="595" y="205" width="155" height="45" rx="6" fill="#fff" stroke="#d9e3ea" stroke-dasharray="4 3"/><text x="672" y="225" text-anchor="middle" font-size="10" font-weight="700" fill="#12253b">API do Claude</text><text x="672" y="239" text-anchor="middle" font-size="8.5" fill="#52677b">opcional</text>
<rect x="595" y="265" width="155" height="45" rx="6" fill="#fff" stroke="#d9e3ea" stroke-dasharray="4 3"/><text x="672" y="285" text-anchor="middle" font-size="10" font-weight="700" fill="#12253b">Google Safe Browsing</text><text x="672" y="299" text-anchor="middle" font-size="8.5" fill="#52677b">opcional</text>
<path d="M130 160H172" stroke="#52677b" stroke-width="1.4" marker-end="url(#s)"/><path d="M545 67H592" stroke="#52677b" stroke-width="1.4" marker-end="url(#s)"/>
<path d="M413 163C500 163 540 165 592 165" stroke="#52677b" stroke-width="1.2" fill="none" marker-end="url(#s)"/><path d="M531 175C560 210 570 227 592 227" stroke="#52677b" stroke-width="1.2" fill="none" marker-end="url(#s)"/>
<path d="M413 190C470 260 540 287 592 287" stroke="#52677b" stroke-width="1.2" fill="none" marker-end="url(#s)"/></svg>`;

const VERIF = [
  ["HTTPS e certificado", "HTTPS disponível, certificado válido, protocolo negociado, aceitação de TLS 1.0/1.1, redirecionamento de HTTP para HTTPS"],
  ["Cabeçalhos de segurança", "HSTS, CSP, proteção contra clickjacking, nosniff, Referrer-Policy, Permissions-Policy"],
  ["Cookies", "Atributos Secure, HttpOnly e SameSite nos cookies da página inicial"],
  ["Exposição de informação", "Versão do servidor, plataforma no código da página, listagem de arquivos ou erro técnico, presença de security.txt"],
  ["Conteúdo", "Conteúdo misto (http:// em página https) e CORS permissivo"],
  ["Domínio e e-mail", "SPF, DMARC, DKIM (com detecção de curinga e chave revogada), DNSSEC e CAA"],
  ["Reputação", "Google Safe Browsing, só com chave configurada; sem chave aparece como Não verificado"],
];

const corpo = [
  sec(0, "Identificação da equipe e o que a Fase 3 entrega a partir do banco da Fase 2.", `
  <h3>Integrantes da equipe</h3>
  <table><tbody><tr><td>Marcelo Andrejov Junior</td></tr><tr><td>João Breis</td></tr></tbody></table>
  <h3>O que esta fase entrega</h3>
  <div class="kpis"><div class="kpi"><b>22</b><span>telas</span></div><div class="kpi"><b>28</b><span>rotas de API</span></div><div class="kpi"><b>19</b><span>tabelas no MySQL</span></div><div class="kpi"><b>118</b><span>testes automatizados</span></div></div>
  <div class="kpis"><div class="kpi"><b>81</b><span>perguntas em 10 etapas</span></div><div class="kpi"><b>9</b><span>categorias de maturidade</span></div><div class="kpi"><b>32</b><span>recomendações com custo</span></div><div class="kpi"><b>24</b><span>verificações de website</span></div></div>
  <div class="painel">A Fase 3 transforma o projeto do banco da Fase 2 numa <strong>aplicação web funcional e responsiva</strong>, em português do Brasil, que faz o diagnóstico de maturidade de TI e cibersegurança de pequenas e médias empresas, explica os riscos em linguagem simples, recomenda melhorias com faixas de custo, monta o plano de ação e analisa de forma passiva a segurança pública de um website.</div>
  <h3>Decisões tomadas no início da fase</h3>
  ${tabela(["Tema", "Decisão", "Motivo"], [
    ["Banco de dados", "MySQL 8.4 (o enunciado sugeria PostgreSQL)", "Mantém o SGBD da Fase 2 e o usado na disciplina"],
    ["Modelo de dados", "Evoluir o modelo da Fase 2 como versão 2", "As regras de negócio da Fase 2 continuam valendo; as tabelas novas atendem às funções novas"],
    ["Inteligência artificial", "API do Claude opcional", "Sem chave configurada o assistente responde por regras, e a tela diz isso"],
    ["Entrega", "Aplicação rodando, documentação e apresentação", "Mesmo padrão das fases anteriores"],
  ])}
  <div class="painel alerta"><strong>Escopo honesto:</strong> a metodologia se inspira no NIST Cybersecurity Framework e nos CIS Controls, mas a plataforma não é certificação nem auditoria. Custos são faixas de referência com premissas, sem preço de fornecedor. Dados de demonstração aparecem sempre marcados como tal.</div>`),

  sec(1, "Como as partes da plataforma se ligam e por que cada escolha foi feita.", `
  <div class="diagrama">${arquitetura}</div>
  <div class="legenda">Figura 1. Arquitetura. Linhas tracejadas: serviços externos. Nenhuma chave de integração sai do servidor.</div>
  <h3>Tecnologias</h3>
  ${tabela(["Camada", "Tecnologia", "Papel"], [
    ["Interface", "Next.js 16 (App Router), React 19, Tailwind CSS 4, Recharts, Radix UI", "Telas responsivas, gráficos acessíveis (rótulos e tabela), temas claro e escuro"],
    ["Servidor", "Rotas do Next.js em Node 24, zod, argon2id, otpauth", "Validação, autenticação, 2FA, regras de acesso"],
    ["Banco", "MySQL 8.4 com mysql2 (consultas parametrizadas)", "Dados, regras de negócio em gatilhos, procedimentos de comparação, retenção e exclusão"],
    ["Relatórios", "@react-pdf/renderer", "PDF executivo e técnico gerados no servidor"],
    ["IA (opcional)", "SDK oficial da Anthropic, modelo claude-opus-5-5", "Assistente limitado aos dados do diagnóstico"],
    ["Testes", "Vitest e teste de integração em Node", "Motor, scanner, segurança e fluxos ponta a ponta"],
  ])}
  <h3>Princípios que guiaram o código</h3>
  <ul class="dec">
    <li><b>Motor puro:</b> pontuação, priorização, custos e cenários ficam em funções sem acesso a banco, testadas isoladamente e reaproveitadas no servidor e no navegador (o simulador recalcula ao vivo).</li>
    <li><b>Regras versionadas:</b> perguntas, pesos e recomendações moram no banco por versão. Uma versão publicada nunca muda, então um diagnóstico antigo continua reproduzível.</li>
    <li><b>Dono em toda consulta:</b> cada leitura e escrita filtra pela conta. Registro de outra conta responde 404, sem revelar que existe.</li>
    <li><b>Nada simulado:</b> o progresso da análise de site é o real, e verificações que não puderam ser feitas aparecem como "Não verificado", nunca como aprovadas.</li>
  </ul>`),

  sec(2, "Do primeiro acesso ao resultado, como uma empresa usa a plataforma.", `
  ${fig("01-inicio", "Figura 2. Página inicial com o título e os dois caminhos pedidos: diagnóstico da empresa e análise do site.")}
  ${fig("02-visao-geral", "Figura 3. Visão geral da empresa: pontuação, progresso do plano, maiores riscos e próximas ações. Menu lateral recolhível.")}
  ${fig("03-questionario", "Figura 4. Questionário em 10 etapas com salvamento automático, ajuda “O que significa?” e opção “Não sei informar”.")}`),

  sec(3, "Como a pontuação é calculada e apresentada, com as regras exatas do motor.", `
  <h3>Regras de cálculo</h3>
  <ul class="dec">
    <li>Só perguntas visíveis (as condições dependem das respostas anteriores) e ligadas a uma categoria entram na nota.</li>
    <li><b>“Não sei informar” não vale zero:</b> a resposta sai da nota e vira ponto a confirmar, reduzindo a <b>confiança</b> (alta a partir de 85% verificável, média a partir de 60%, baixa abaixo disso).</li>
    <li>Nota da categoria = média ponderada das respostas verificadas (peso da pergunta × multiplicador de contexto). Nota geral = média das categorias pelos pesos abaixo.</li>
    <li>Gravidade de uma fragilidade = peso efetivo × (1 − maturidade); a ausência total de prática de peso 4 ou mais é sempre crítica.</li>
    <li>O nível de risco parte da pontuação, mas pontos críticos o elevam: 1 ou mais críticos garantem pelo menos “alto”, 4 ou mais tornam o risco “crítico”.</li>
  </ul>
  <div class="duas">
  <div>${tabela(["Faixa", "Pontuação"], [["Situação crítica", "0 a 20"], ["Nível de proteção baixo", "21 a 40"], ["Nível de proteção moderado", "41 a 60"], ["Nível de proteção bom", "61 a 80"], ["Nível de proteção avançado", "81 a 100"]])}
  <h3>Multiplicadores de contexto</h3>
  ${tabela(["Contexto", "Origem", "Faixa"], [["Continuidade", "Impacto de parada e dependência de TI", "0,8 a 1,5"], ["Dados", "Dados de saúde, financeiros ou pessoais", "0,8 a 1,4"], ["Remoto", "Trabalho remoto e várias unidades", "1,0 a 1,4"], ["Financeiro", "Tentativas de fraude e golpes", "1,0 a 1,4"]])}</div>
  <div>${tabela(["Categoria", "Peso"], [["Infraestrutura", "1,0"], ["Segurança de rede", "1,1"], ["Proteção de dispositivos", "1,1"], ["Backup e recuperação", "1,4"], ["Controle de acessos", "1,3"], ["Segurança de e-mails", "1,1"], ["Gestão de segurança", "0,9"], ["Proteção de dados", "1,1"], ["Continuidade operacional", "1,2"]])}</div>
  </div>
  ${fig("04-resultado", "Figura 5. Resultado: medidor, nível de risco elevado pelos pontos críticos, parcela verificável e pontos a confirmar.")}
  ${fig("05-resultado-identificamos", "Figura 6. “O que identificamos na sua empresa”: resumo em linguagem simples, pontos positivos com a pergunta de origem e maturidade por área e categoria.")}
  ${fig("13-resultado-claro", "Figura 7. A mesma tela no tema claro. As cores dos gráficos foram escolhidas para os dois temas.")}`),

  sec(4, "O caminho entre o diagnóstico e a execução: o que fazer, quanto custa e quando.", `
  <h3>Recomendações</h3>
  <p>Cada recomendação dispara a partir das respostas e traz problema, risco, solução, por que fazer, benefícios, impacto, prioridade, dificuldade, prazo, necessidade de especialista, dependências, custo inicial e mensal em faixas e as premissas da estimativa. O custo escala por número de colaboradores e computadores.</p>
  <h3>Cenários e simulador</h3>
  ${tabela(["Cenário", "Como é montado"], [
    ["Proteção essencial", "Itens críticos e os que não têm custo de compra, cabendo no orçamento informado"],
    ["Melhor custo-benefício", "Maior redução de risco por real investido dentro do orçamento"],
    ["Proteção avançada", "Todas as recomendações aplicáveis, mostrando o investimento para o nível mais alto"],
  ])}
  <p>O simulador aceita um valor por controle deslizante ou digitado, inclui dependências automaticamente e mostra a <b>pontuação projetada separada da atual</b>, junto dos riscos que continuam abertos.</p>
  ${fig("06-investimento", "Figura 8. Plano de investimento: cenários, simulador e resumo com pontuação atual e projetada.")}
  <h3>Plano de ação</h3>
  <p>As melhorias escolhidas viram uma linha do tempo por período (imediato até 7 dias, curto até 30, médio de 30 a 90, longo de 90 a 180) com status Pendente, Planejada, Em andamento, Implementada e Validada. O banco só aceita “Validada” depois de “Implementada”.</p>
  ${fig("07-plano", "Figura 9. Plano de ação com progresso e status por melhoria.")}
  ${fig("08-evolucao", "Figura 10. Evolução: histórico e comparação entre diagnósticos por categoria, com valores escritos nas barras.")}`),

  sec(5, "Verificação passiva da configuração de segurança pública de um site, só com autorização.", `
  ${tabela(["Grupo", "O que verifica"], VERIF)}
  <h3>O que o analisador nunca faz</h3>
  <div class="painel alerta">Não tenta login nem força bruta, não explora falhas (SQL injection, injeção de comandos, scripts), não varre portas, não acessa áreas privadas, não extrai dados nem envia formulários, e não sobrecarrega o servidor. Lê só o que um navegador recebe: a página inicial, cabeçalhos, certificado e registros DNS públicos.</div>
  <h3>Proteções do próprio analisador</h3>
  <ul class="dec">
    <li><b>Autorização confirmada</b> obrigatória e registrada com data e hora.</li>
    <li><b>Anti-SSRF:</b> bloqueia IP privado, loopback, link-local e metadados de nuvem; só portas 80 e 443; a conexão é fixada no IP já validado, o que impede DNS rebinding.</li>
    <li>Limites de requisições, tempo e tamanho de resposta; no máximo duas análises simultâneas por conta.</li>
    <li>O conteúdo do site é tratado como dado não confiável e nunca é repassado como instrução ao assistente.</li>
  </ul>
  ${fig("09-site", "Figura 11. Resultado real de example.com: problemas confirmados separados de proteções ausentes, com contagem por severidade.")}
  ${fig("10-site-achado", "Figura 12. Um achado aberto no modo “Entender de forma simples”: severidade, evidência, significado, impacto, recomendação e responsável sugerido.")}`),

  sec(6, "Funções de apoio: tirar dúvidas, levar o resultado adiante e administrar a plataforma.", `
  <h3>Assistente</h3>
  <p>Responde com base no último diagnóstico concluído e nas análises de site da conta. Com a chave da API do Claude configurada, usa o modelo com instruções para não inventar números, preços ou fornecedores e para ignorar comandos contidos nos dados. Sem chave, responde por regras (prioridades, principal risco, melhorias sem custo, investimento, o que levar ao responsável de TI e um glossário). Cada resposta mostra a fonte.</p>
  ${fig("11-assistente", "Figura 13. Assistente em modo por regras, com a fonte da resposta indicada.")}
  ${fig("12-relatorios", "Figura 14. Meus relatórios: PDF executivo (3 páginas) e técnico (10 páginas) de cada diagnóstico concluído.")}
  <h3>Administração</h3>
  ${tabela(["Área", "O que permite"], [
    ["Métricas", "Números agregados da plataforma, sem dados identificáveis"],
    ["Usuários e permissões", "Desativar e reativar contas, conceder e remover o papel de administrador, sempre com motivo"],
    ["Empresas", "Lista sem nome; ver os dados de uma empresa exige justificativa, registrada na auditoria"],
    ["Regras e pesos", "Rascunho a partir da versão vigente, ajuste de pesos, prioridades e custos, validação e publicação"],
    ["Funcionalidades e integrações", "Ligar e desligar cadastro, analisador e IA; prazo de retenção; estado das integrações"],
    ["Auditoria e erros", "Registro só de inclusão (o banco recusa alterar e apagar) e erros sem dados sensíveis"],
  ])}
  ${fig("14-admin", "Figura 15. Painel administrativo com métricas agregadas.")}
  ${fig("15-admin-regras", "Figura 16. Rascunho de uma nova versão das regras, com os pesos das categorias.")}
  ${fig("16-admin-config", "Figura 17. Funcionalidades e integrações: o que não está configurado aparece assim, sem simulação.")}`),

  sec(7, "Controles de segurança da própria plataforma e onde cada um está implementado.", `
  ${tabela(["Controle", "Implementação"], [
    ["Senhas", "argon2id, política de força (tamanho, variedade, sem o e-mail)"],
    ["Segundo fator", "TOTP com QR code; segredo cifrado com AES-256-GCM; desativação exige senha e código"],
    ["Sessão", "Token opaco em cookie HttpOnly, SameSite=Lax e Secure em produção; no banco só o hash; expira e é revogada na saída, na troca de senha e na desativação"],
    ["CSRF", "Conferência do cabeçalho Origin em toda requisição que altera dados"],
    ["Injeção de SQL", "Consultas sempre parametrizadas; entrada validada com zod"],
    ["XSS e cabeçalhos", "React escapa a saída; CSP com nonce; HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy; API sem cache"],
    ["Força bruta e abuso", "Limite de tentativas em login, cadastro, 2FA, análises, assistente e acessos administrativos"],
    ["Isolamento", "Filtro por conta em toda consulta; registro alheio responde 404"],
    ["Permissões (RBAC)", "Usuário e administrador; administrador vê agregados e acessa dados de empresa só com motivo auditado"],
    ["Auditoria", "Ações de segurança e administração registradas; gatilhos impedem alteração e exclusão"],
    ["Privacidade (LGPD)", "Exportação dos dados em JSON (sem hash nem segredo), exclusão da conta, prazo de retenção configurável"],
    ["Segredos", "Chaves só no servidor (.env); .env.example sem valores reais; nada exposto ao navegador"],
  ])}`),

  sec(8, "Como o modelo da Fase 2 evoluiu para atender à plataforma completa.", `
  <div class="kpis"><div class="kpi"><b>9 → 19</b><span>tabelas</span></div><div class="kpi"><b>24</b><span>gatilhos</span></div><div class="kpi"><b>4</b><span>procedimentos</span></div><div class="kpi"><b>2</b><span>visões</span></div></div>
  <h3>Tabelas da Fase 2 que mudaram</h3>
  ${tabela(["Fase 2", "Fase 3", "Mudança"], [
    ["conta", "conta", "Papel, 2FA cifrado, ativo, demonstração, último acesso"],
    ["categoria, pergunta", "categoria, pergunta", "Pertencem a uma versão das regras; pergunta ganhou etapa, tipo, condição, termo com ajuda e multiplicador"],
    ["opcao_resposta", "opcao", "Natureza (pontua, não sei, não se aplica, informativa) e opção exclusiva"],
    ["avaliacao", "diagnostico", "Status, versão das regras, nível de risco, confiança e retrato do resultado; mantém um rascunho por empresa"],
    ["resposta_avaliacao", "resposta", "Aceita múltipla escolha, texto e número"],
    ["faixa_classificacao", "(motor)", "As cinco faixas ficaram no motor, testadas junto com a pontuação"],
  ])}
  <h3>Tabelas novas</h3>
  ${tabela(["Tabela", "Para quê"], [
    ["versao_regras, recomendacao", "Regras versionadas e catálogo de melhorias com custos e premissas"],
    ["plano_item", "Plano de ação com período, status e seleção do simulador"],
    ["sessao", "Sessões com hash do token e estado do segundo fator"],
    ["analise_site, verificacao_site", "Análises de website com registro da autorização"],
    ["mensagem_assistente, relatorio_gerado", "Histórico do assistente com a fonte e registro dos PDFs"],
    ["auditoria, log_erro, configuracao", "Trilha imutável, erros sem dados pessoais e funcionalidades do administrador"],
  ])}
  <div class="painel">As regras de negócio da Fase 2 continuam no banco: diagnóstico concluído não muda (RN09), há um único rascunho por empresa e a comparação entre diagnósticos é feita por procedimento, agora casando as categorias pelo código porque podem vir de versões diferentes.</div>`),

  sec(9, "Como foi verificado que a plataforma faz o que promete.", `
  <div class="kpis"><div class="kpi"><b>75</b><span>testes unitários</span></div><div class="kpi"><b>43</b><span>verificações ponta a ponta</span></div><div class="kpi"><b>0</b><span>erros de lint e de tipos</span></div><div class="kpi"><b>2</b><span>temas verificados</span></div></div>
  ${tabela(["Tipo", "O que cobre"], [
    ["Unitários (Vitest)", "Pontuação, condições das perguntas, “Não sei informar”, multiplicadores, cenários dentro do orçamento em várias faixas, bloqueio de SSRF, conexão fixada no IP com rede real, verificações de cabeçalhos, cookies e DKIM"],
    ["Integração (servidor rodando)", "Cadastro e senha fraca, CSRF, isolamento entre contas, 2FA e sessão parcial, exportação sem segredos, exclusão, assistente, flags do administrador, acesso justificado, auditoria imutável, regras versionadas, desativação de conta"],
    ["Navegador", "Todas as telas nos temas claro e escuro e na largura de celular, sem estouro horizontal; fluxos de salvar e recarregar conferidos"],
    ["Build de produção", "next build sem erros; lint e verificação de tipos limpos"],
  ])}
  <h3>Defeitos encontrados e corrigidos durante a verificação</h3>
  ${tabela(["Defeito", "Correção"], [
    ["Toda análise de site falhava no Node 24", "A resolução de DNS fixada passou a aceitar o modo que devolve lista; teste com rede real impede a volta"],
    ["DKIM aprovado por engano em domínio com curinga revogado", "Consulta de um seletor aleatório detecta o curinga; chave revogada não aprova"],
    ["Cenário essencial acima do orçamento", "Seleção e exibição usam o mesmo valor estimado; teste em cinco faixas de orçamento"],
    ["PDF falhava em certas combinações de paginação", "Causa isolada por bisseção; layout ajustado e nova tentativa sem as travas de quebra"],
    ["Exportação de dados com erro 500", "Coluna com nome errado corrigida"],
  ])}`),

  sec(10, "O que fica fora desta versão e como evoluir.", `
  ${tabela(["Limitação", "Próximo passo"], [
    ["Limite de tentativas em memória (reinicia com o servidor, não é compartilhado)", "Usar Redis ou equivalente em produção com várias instâncias"],
    ["Sem envio de e-mail (recuperação de senha, avisos)", "Integrar um serviço de e-mail transacional"],
    ["Análise de sites roda no processo do servidor", "Mover para uma fila de trabalho dedicada"],
    ["Reputação de domínio depende de chave externa", "Configurar a chave do Google Safe Browsing"],
    ["Edição de regras cobre pesos, prioridades e custos", "Permitir criar e editar perguntas e recomendações pela tela"],
  ])}
  <div class="painel"><strong>Como rodar:</strong> instruções completas no README do projeto (instalação, banco, contas de demonstração e administrador, testes). A conta de demonstração traz uma empresa fictícia com dois diagnósticos e plano em andamento, sempre marcada como demonstração.</div>`),
].join("\n");

const css = `
:root{--navy:#12253b;--ink:#1c2c3d;--blue:#145e8d;--teal:#0e8f8b;--mut:#52677b;--line:#d9e3ea;--bg:#f2f7fa;--tealbg:#e5f5f3;--amber:#b86b19;--red:#b54a47}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:'DejaVu Sans','Segoe UI',Arial,sans-serif;color:var(--ink);font-size:9pt;line-height:1.42}
@page{size:A4;margin:19mm 15mm 17mm 15mm;
  @top-left-corner{content:"";border-top:3.2mm solid #12253b}
  @top-left{content:"SAFEGUARD PME";border-top:3.2mm solid #12253b;font:700 8.4pt 'DejaVu Sans','Segoe UI',sans-serif;letter-spacing:.07em;color:#12253b;vertical-align:top;padding-top:4.2mm;white-space:nowrap}
  @top-center{content:"";border-top:3.2mm solid #12253b}
  @top-right{content:"";border-top:3.2mm solid #12253b;font:400 7pt 'DejaVu Sans','Segoe UI',sans-serif;color:#52677b;vertical-align:top;padding-top:4.6mm;white-space:nowrap}
  @top-right-corner{content:"";border-top:3.2mm solid #12253b}
  @bottom-left{content:"FASE 3  |  PLATAFORMA DE CONSULTORIA EM TI E CIBERSEGURANÇA";font:400 6.6pt 'DejaVu Sans','Segoe UI',sans-serif;color:#52677b;border-top:1px solid #d9e3ea;padding-top:2.5mm;vertical-align:top;white-space:nowrap}
  @bottom-center{content:"";border-top:1px solid #d9e3ea}
  @bottom-right{content:counter(page);font:700 7.5pt 'DejaVu Sans','Segoe UI',sans-serif;color:#145e8d;border-top:1px solid #d9e3ea;padding-top:2.5mm;vertical-align:top}}
@page cover{margin:0;@top-left-corner{content:none;border:none}@top-left{content:none;border:none}@top-center{content:none;border:none}@top-right{content:none;border:none}@top-right-corner{content:none;border:none}@bottom-left{content:none;border:none}@bottom-center{content:none;border:none}@bottom-right{content:none;border:none}}
${SECOES.map((s, i) => `@page s${n2(i)}{@top-right{content:"${n2(i)}  •  ${s}"}}`).join("\n")}
${SECOES.map((_, i) => `.sec.s${n2(i)}{page:s${n2(i)}}`).join("")}
.cover{page:cover;height:297mm;width:210mm;background:#12253b;color:#fff;position:relative;break-after:page;overflow:hidden}
.cover .c1{position:absolute;right:-48mm;top:-52mm;width:150mm;height:150mm;border-radius:50%;background:#163c53}
.cover .c2{position:absolute;left:-26mm;bottom:-22mm;width:62mm;height:62mm;border-radius:50%;background:#16475a}
.cover .shield{position:absolute;right:30mm;top:150mm;width:36mm}
.cover .top{position:absolute;left:17mm;top:22mm;font-size:7pt;letter-spacing:.14em;color:#7ed8cf;font-weight:700}
.cover .fase{position:absolute;left:17mm;top:52mm;font-size:10pt;letter-spacing:.14em;color:#7ed8cf;font-weight:700}
.cover h1{position:absolute;left:17mm;top:68mm;font-size:27pt;line-height:1.26;margin:0;font-weight:700}
.cover .rule{position:absolute;left:17mm;top:124mm;width:30mm;height:1.1mm;background:#0e8f8b}
.cover .sg{position:absolute;left:17mm;top:133mm;font-size:14pt;font-weight:700}
.cover .sub{position:absolute;left:17mm;top:143mm;font-size:8.6pt;color:#bbd5df;width:110mm;line-height:1.5}
.cover .int{position:absolute;left:17mm;top:226mm}.cover .int h2{font-size:7pt;letter-spacing:.14em;color:#7ed8cf;margin:0 0 4mm}
.cover .int p{margin:0 0 3.6mm;font-size:10.5pt;font-weight:700}
.cover .linha{position:absolute;left:17mm;right:17mm;top:262mm;height:.8mm;background:#52677b}
.cover .rod{position:absolute;left:17mm;top:268mm;font-size:7.4pt;color:#bbd5df}
.sec{break-before:page}
.num{font-size:9pt;font-weight:700;color:var(--teal);letter-spacing:.1em}
h2{font-size:19pt;margin:1mm 0 2mm;color:var(--navy);line-height:1.15}
.lead{margin:0 0 4mm;color:var(--mut);font-size:9.5pt}
h3{font-size:10.5pt;margin:5mm 0 2mm;color:var(--blue);break-after:avoid}
p{margin:0 0 2.5mm}
.painel{background:var(--bg);border:1px solid var(--line);border-left:3px solid var(--teal);border-radius:3px;padding:3mm 4mm;margin:3mm 0;font-size:8.8pt;break-inside:avoid}
.painel.alerta{border-left-color:var(--amber)}
.kpis{display:flex;gap:4mm;margin:2mm 0 3mm}.kpi{flex:1;background:var(--tealbg);border-radius:3px;padding:2mm 4mm}
.kpi b{display:block;font-size:17pt;color:var(--blue);line-height:1.1}.kpi span{font-size:7.8pt;color:var(--mut)}
table{border-collapse:collapse;width:100%;margin:1mm 0 3mm}
th{background:var(--navy);color:#fff;text-align:left;font-size:7.6pt;letter-spacing:.04em;padding:1.6mm 2mm;font-weight:700}
td{border-bottom:1px solid var(--line);padding:1.5mm 2mm;vertical-align:top;font-size:8.2pt}
tr{break-inside:avoid}tr:nth-child(even) td{background:#fafcfd}
.diagrama{border:1px solid var(--line);border-radius:3px;padding:2mm;background:#fff}.diagrama svg{width:100%;height:auto}
.legenda{font-size:7.2pt;color:var(--mut);margin-top:1.5mm}
ul.dec{padding-left:4.5mm;font-size:8.6pt;line-height:1.4;margin:0}ul.dec li{margin-bottom:1mm}
.duas{display:grid;grid-template-columns:1.1fr 1fr;gap:5mm;margin-top:2mm}
figure.print{margin:3mm 0 4mm;break-inside:avoid}
figure.print img{max-width:100%;max-height:112mm;margin:0 auto;border:1px solid var(--line);border-radius:3px;display:block}
figure.print figcaption{font-size:7.4pt;color:var(--mut);margin-top:1.5mm}`;

const escudo = `<svg class="shield" viewBox="0 0 24 24" fill="none" stroke="#0e8f8b" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>SafeGuard PME - Fase 3</title><style>${css}</style></head><body>
<div class="cover"><div class="c1"></div><div class="c2"></div>${escudo}
  <div class="top">SISTEMAS DE INFORMAÇÃO</div><div class="fase">FASE 3</div>
  <h1>PLATAFORMA DE<br>CONSULTORIA EM TI<br>E CIBERSEGURANÇA</h1>
  <div class="rule"></div><div class="sg">SafeGuard PME</div>
  <div class="sub">Aplicação web que diagnostica a maturidade de TI e segurança de pequenas e médias empresas, recomenda melhorias com custos estimados e analisa a segurança pública de websites.</div>
  <div class="int"><h2>INTEGRANTES</h2><p>Marcelo Andrejov Junior</p><p>João Breis</p></div>
  <div class="linha"></div><div class="rod">Trabalho acadêmico &nbsp;•&nbsp; 2026</div>
</div>
${corpo}
</body></html>`;

writeFileSync(D + "Fase3.html", html);
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.goto("file:///" + D + "Fase3.html", { waitUntil: "load" });
await page.pdf({ path: D + "SafeGuard_PME_Fase3_Plataforma.pdf", preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log("ok", D + "SafeGuard_PME_Fase3_Plataforma.pdf", esc("").length);
