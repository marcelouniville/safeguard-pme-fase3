// Gera a apresentação da Fase 3 (16:9) no padrão da Fase 2. Uso: node monta-apresentacao.mjs
// Depende de Fase3.html (gerado por monta-documento.mjs), de onde reaproveita o diagrama de arquitetura.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("C:/tmp/safeguard-fase2/validador/node_modules/playwright-core");

const D = new URL("./", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
const arquitetura = readFileSync(D + "Fase3.html", "utf8").match(/<svg viewBox="0 0 760 330"[\s\S]*?<\/svg>/)[0];

let n = 1;
const slide = (secao, corpo) => {
  n++;
  return `<section class="slide"><div class="topbar"></div><div class="brand">SAFEGUARD PME</div><div class="sec">${secao}</div>
  <div class="content">${corpo}</div><div class="foot"><span>FASE 3  |  PLATAFORMA DE CONSULTORIA EM TI E CIBERSEGURANÇA</span><span class="num">${n}</span></div></section>`;
};
const img = (arq, legenda) => `<figure><img src="prints/${arq}.png"><figcaption>${legenda}</figcaption></figure>`;
const itens = (lista) => `<ul class="it">${lista.map((i) => `<li>${i}</li>`).join("")}</ul>`;

const capa = `<section class="slide capa"><div class="c1"></div><div class="c2"></div>
  <svg class="shield" viewBox="0 0 100 112" fill="none" stroke="#58ccc3" stroke-width="2"><path d="M50 3 L95 14 V58 C95 82 74 100 50 109 C26 100 5 82 5 58 V14 Z"/><path d="M30 56 L45 71 L72 40" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
  <div class="top">SISTEMAS DE INFORMAÇÃO</div><div class="fase">FASE 3  •  APRESENTAÇÃO</div>
  <h1>Plataforma de consultoria<br>em TI e cibersegurança</h1><div class="rule"></div>
  <div class="sg">SafeGuard PME</div>
  <div class="sub">Diagnóstico de maturidade, recomendações com custo estimado e análise passiva de websites para pequenas e médias empresas.</div>
  <div class="int"><h2>INTEGRANTES</h2><p>Marcelo Andrejov Junior</p><p>João Breis</p></div>
  <div class="rod">Trabalho acadêmico  •  2026</div></section>`;

const slides = [
  capa,
  slide("Visão geral", `<h1>Da modelagem à plataforma</h1>
    <p class="lead">A Fase 2 projetou o banco. A Fase 3 entrega a aplicação web completa, rodando sobre ele.</p>
    <div class="duas"><div class="col">${itens([
      "<b>Diagnóstico em 10 etapas</b> com perguntas que se adaptam às respostas",
      "<b>Pontuação de 0 a 100</b> em 9 categorias, com nível de risco e confiança",
      "<b>Recomendações com faixa de custo</b>, cenários e simulador de orçamento",
      "<b>Plano de ação</b> por período, com status até a validação",
      "<b>Analisador de websites</b> passivo e só com autorização",
      "<b>Assistente, relatórios PDF e administração</b> com regras versionadas"])}</div>
    <div class="col kpis"><div class="kpi"><b>22</b><span>telas</span></div><div class="kpi"><b>81</b><span>perguntas</span></div><div class="kpi"><b>32</b><span>recomendações</span></div>
    <div class="kpi"><b>24</b><span>verificações de site</span></div><div class="kpi"><b>19</b><span>tabelas MySQL</span></div><div class="kpi"><b>118</b><span>testes</span></div></div></div>`),
  slide("Arquitetura", `<h1>Arquitetura da solução</h1>
    <p class="lead">Next.js 16 e React 19 no servidor e na tela, MySQL 8.4 como banco, serviços externos opcionais.</p>
    <div class="diag">${arquitetura}</div>`),
  slide("Jornada do usuário", `<h1>Como a empresa usa</h1><p class="lead">Da página inicial ao questionário, com salvamento automático e ajuda em cada termo técnico.</p>
    <div class="par">${img("01-inicio", "Página inicial com os dois caminhos")}${img("03-questionario", "Questionário: “O que significa?” e “Não sei informar”")}</div>`),
  slide("Diagnóstico", `<div class="lado"><div class="txt"><h1>Pontuação explicável</h1>${itens([
      "Média ponderada pelos pesos da pergunta, da categoria e do <b>contexto</b> da empresa (dados sensíveis, dependência de TI, trabalho remoto, fraude)",
      "<b>“Não sei informar” não vale zero:</b> reduz a confiança, não a nota",
      "Pontos críticos <b>elevam o nível de risco</b> mesmo com nota razoável",
      "Cinco faixas, de “Situação crítica” a “Proteção avançada”"])}</div>
    ${img("04-resultado", "Resultado com medidor, risco e pontos a confirmar")}</div>`),
  slide("Investimento e plano", `<h1>Do risco ao orçamento</h1><p class="lead">Três cenários dentro do orçamento informado, simulador ao vivo e plano por período. Custos em faixas, com premissas, sem preço de fornecedor.</p>
    <div class="par">${img("06-investimento", "Cenários e simulador com pontuação projetada")}${img("07-plano", "Plano de ação com status")}</div>`),
  slide("Analisador de websites", `<div class="lado"><div class="txt"><h1>Análise passiva de sites</h1>${itens([
      "HTTPS, certificado e TLS, cabeçalhos, cookies, exposição, SPF/DMARC/DKIM, DNSSEC e reputação",
      "<b>Problema confirmado</b> separado de <b>proteção ausente</b>",
      "Exige autorização; bloqueia rede interna e DNS rebinding (anti-SSRF)",
      "<b>Nunca</b> tenta login, explora falhas, varre portas ou sobrecarrega o site"])}</div>
    ${img("10-site-achado", "Achado explicado: evidência, impacto e recomendação")}</div>`),
  slide("Apoio e administração", `<h1>Assistente e administração</h1><p class="lead">O assistente responde só com os dados do diagnóstico (Claude opcional, regras sem chave). O administrador versiona regras e acessa dados de empresa só com motivo auditado.</p>
    <div class="par">${img("11-assistente", "Assistente com a fonte de cada resposta")}${img("14-admin", "Painel administrativo com métricas agregadas")}</div>`),
  slide("Segurança da plataforma", `<h1>Segurança da própria plataforma</h1><p class="lead">Quem avalia segurança precisa praticá-la.</p>
    <div class="grade">${[
      ["Senhas", "argon2id e política de força"], ["2FA", "TOTP com segredo cifrado (AES-256-GCM)"], ["Sessão", "Cookie HttpOnly, só o hash no banco"],
      ["CSRF e XSS", "Origin conferido, CSP com nonce"], ["SQL injection", "Consultas parametrizadas, zod"], ["Abuso", "Limite de tentativas por rota"],
      ["Isolamento", "Filtro por conta; registro alheio = 404"], ["Auditoria", "Gatilhos impedem alterar ou apagar"], ["LGPD", "Exportação, exclusão e retenção"],
    ].map(([t, d]) => `<div class="cel"><b>${t}</b><span>${d}</span></div>`).join("")}</div>`),
  slide("Banco e testes", `<h1>Banco v2 e validação</h1>
    <div class="duas"><div class="col"><h3>Evolução do modelo da Fase 2</h3>${itens([
      "9 → <b>19 tabelas</b>, 24 gatilhos, 4 procedimentos, 2 visões",
      "Regras versionadas: versão publicada nunca muda, diagnóstico antigo reproduzível",
      "Regras da Fase 2 mantidas: diagnóstico concluído imutável, um rascunho por empresa",
      "Plano só vira “Validada” depois de “Implementada”"])}</div>
    <div class="col"><h3>Como foi verificado</h3>${itens([
      "<b>75 testes unitários</b>: motor, cenários, anti-SSRF, verificações",
      "<b>43 verificações ponta a ponta</b>: CSRF, isolamento, 2FA, admin, auditoria",
      "Todas as telas nos temas claro e escuro e no celular",
      "Defeitos achados na verificação foram corrigidos e ganharam teste"])}</div></div>`),
  slide("Encerramento", `<h1>Limitações e próximos passos</h1>
    <div class="duas"><div class="col">${itens([
      "Limite de tentativas em memória → Redis em produção",
      "Sem e-mail transacional (recuperação de senha, avisos)",
      "Análise de sites no processo do servidor → fila dedicada",
      "Reputação depende da chave do Google Safe Browsing"])}</div>
    <div class="col"><div class="selo"><b>Escopo honesto.</b> Inspirada no NIST CSF e nos CIS Controls, a plataforma orienta; não é certificação nem auditoria. Integrações não configuradas aparecem assim na tela, e dados de demonstração vêm sempre marcados.</div>
    <p class="obrigado">Obrigado!</p></div></div>`),
].join("\n");

const css = `
:root{--navy:#12253b;--ink:#1c2c3d;--blue:#145e8d;--teal:#0e8f8b;--mut:#52677b;--line:#d9e3ea;--bg:#f2f7fa;--tealbg:#e5f5f3}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
@page{size:338.667mm 190.5mm;margin:0}
body{margin:0;font-family:'Segoe UI','DejaVu Sans',Arial,sans-serif;color:var(--ink)}
.slide{position:relative;width:338.667mm;height:190.5mm;overflow:hidden;break-after:page;background:#fff}.slide:last-child{break-after:auto}
.topbar{position:absolute;left:0;right:0;top:0;height:4mm;background:var(--navy)}
.brand{position:absolute;left:18mm;top:9mm;font-weight:700;letter-spacing:.1em;font-size:10pt;color:var(--navy)}
.sec{position:absolute;right:18mm;top:9.5mm;font-size:9.5pt;color:var(--mut)}
.content{position:absolute;left:18mm;right:18mm;top:20mm;bottom:15mm}
.foot{position:absolute;left:18mm;right:18mm;bottom:6mm;border-top:1px solid var(--line);padding-top:2mm;display:flex;justify-content:space-between;font-size:8pt;color:var(--mut);letter-spacing:.04em}
.foot .num{font-weight:700;color:var(--blue);font-size:9pt}
h1{font-size:26pt;margin:0 0 2mm;color:var(--navy);line-height:1.15}
h3{margin:0 0 3mm;font-size:15pt;color:var(--blue)}
.lead{font-size:13pt;color:var(--mut);margin:0 0 5mm;line-height:1.4}
.capa{background:#12253b;color:#fff}
.capa .c1{position:absolute;right:-38mm;top:-60mm;width:170mm;height:170mm;border-radius:50%;background:#163c53}
.capa .c2{position:absolute;left:-30mm;bottom:-34mm;width:80mm;height:80mm;border-radius:50%;background:#16475a}
.capa .shield{position:absolute;right:42mm;top:86mm;width:46mm}
.capa .top{position:absolute;left:24mm;top:20mm;font-size:9pt;letter-spacing:.16em;color:#7ed8cf;font-weight:700}
.capa .fase{position:absolute;left:24mm;top:44mm;font-size:12pt;letter-spacing:.14em;color:#7ed8cf;font-weight:700}
.capa h1{position:absolute;left:24mm;top:56mm;margin:0;color:#fff;font-size:36pt;line-height:1.15}
.capa .rule{position:absolute;left:24mm;top:93mm;width:38mm;height:1.3mm;background:#0e8f8b}
.capa .sg{position:absolute;left:24mm;top:100mm;font-size:19pt;font-weight:700}
.capa .sub{position:absolute;left:24mm;top:111mm;font-size:12.5pt;color:#bbd5df;width:165mm;line-height:1.5}
.capa .int{position:absolute;left:24mm;top:140mm}.capa .int h2{font-size:9pt;letter-spacing:.16em;color:#7ed8cf;margin:0 0 3mm}
.capa .int p{margin:0 0 2mm;font-size:14pt;font-weight:700}
.capa .rod{position:absolute;left:24mm;bottom:12mm;font-size:10pt;color:#bbd5df}
.duas{display:flex;gap:14mm}.col{flex:1}
ul.it{margin:0;padding-left:6mm;font-size:14pt;line-height:1.4}ul.it li{margin-bottom:4mm}ul.it b{color:var(--navy)}
.kpis{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5mm;align-content:start}
.kpi{background:var(--tealbg);border-radius:3mm;padding:8mm 4mm;text-align:center}.kpi b{display:block;font-size:34pt;line-height:1.05;color:var(--blue)}.kpi span{font-size:11.5pt;color:var(--mut)}
.diag{border:1px solid var(--line);border-radius:3mm;padding:3mm;height:118mm;display:flex;align-items:center;justify-content:center}.diag svg{height:100%;width:auto;max-width:100%}
figure{margin:0}figure img{width:100%;border:1px solid var(--line);border-radius:2mm;display:block}figcaption{font-size:10pt;color:var(--mut);margin-top:2mm}
.par{display:grid;grid-template-columns:1fr 1fr;gap:8mm}
.lado{display:grid;grid-template-columns:1fr 1.25fr;gap:10mm;align-items:start}.lado .txt h1{margin-bottom:6mm}.lado ul.it{font-size:13.5pt}
.grade{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm}
.cel{background:var(--bg);border-left:1.2mm solid var(--teal);border-radius:1mm;padding:5mm 6mm}.cel b{display:block;font-size:15pt;color:var(--navy);margin-bottom:1.5mm}.cel span{font-size:12pt;color:var(--mut)}
.selo{background:var(--bg);border-left:1.2mm solid var(--teal);padding:5mm 6mm;font-size:13pt;line-height:1.45;border-radius:1mm}
.obrigado{font-size:30pt;font-weight:700;color:var(--teal);margin:14mm 0 0}`;

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>SafeGuard PME - Fase 3 - Apresentação</title><style>${css}</style></head><body>${slides}</body></html>`;
writeFileSync(D + "Apresentacao.html", html);
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.goto("file:///" + D + "Apresentacao.html", { waitUntil: "load" });
const estouro = await page.evaluate(() => [...document.querySelectorAll(".content")].map((c, i) => c.scrollHeight > c.clientHeight + 2 ? `slide ${i + 2}: +${c.scrollHeight - c.clientHeight}px` : null).filter(Boolean));
await page.pdf({ path: D + "SafeGuard_PME_Fase3_Apresentacao.pdf", preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log("ok", estouro.length ? estouro : "sem estouro");
