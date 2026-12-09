// Captura os prints do documento a partir da aplicação rodando.
// Uso (na pasta documento): node --env-file=../app/.env captura.mjs [http://localhost:3100]
// A senha da demonstração vem do .env; a conta de admin é temporária e criada aqui.
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
const require = createRequire(import.meta.url);
const { chromium } = require("C:/tmp/safeguard-fase2/validador/node_modules/playwright-core");
const mysql = require("C:/tmp/safeguard-fase3/app/node_modules/mysql2/promise");

const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = new URL("./prints/", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
const browser = await chromium.launch({ channel: "chrome" });

async function contexto(claro = false) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, locale: "pt-BR" });
  await ctx.addInitScript((c) => { try { localStorage.setItem("sg-tema", c ? "claro" : "escuro"); localStorage.setItem("sg-menu", "aberto"); } catch {} }, claro);
  // O indicador do modo de desenvolvimento do Next não faz parte da aplicação.
  await ctx.addInitScript(() => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.documentElement.appendChild(s); });
  return ctx;
}
async function entrar(page, email, senha) {
  const r = await page.request.post(`${BASE}/api/auth/entrar`, { data: { email, senha }, headers: { origin: BASE } });
  if (r.status() !== 200) throw new Error(`login ${email}: ${r.status()}`);
}
async function foto(page, caminho, nome, { rolar = 0, antes, alto } = {}) {
  await page.setViewportSize({ width: 1440, height: alto ?? 900 });
  await page.goto(BASE + caminho, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  if (antes) await antes(page);
  if (rolar) await page.evaluate((y) => window.scrollTo(0, y), rolar);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}${nome}.png` });
  console.log("print", nome);
}
const api = (page, url, metodo, corpo) => page.request.fetch(BASE + url, { method: metodo, data: corpo, headers: { origin: BASE } });

// Página inicial (sem login)
{
  const ctx = await contexto(); const p = await ctx.newPage();
  await foto(p, "/", "01-inicio");
  await ctx.close();
}

// Conta de demonstração
const demo = await contexto(); const p = await demo.newPage();
await entrar(p, "demo@safeguard.local", process.env.DEMO_PASSWORD);
await foto(p, "/painel", "02-visao-geral");
await foto(p, "/painel/diagnosticos/2", "04-resultado");
await foto(p, "/painel/diagnosticos/2", "05-resultado-identificamos", { antes: (pg) => pg.evaluate(() => { const h = [...document.querySelectorAll("h2,h3")].find((e) => e.textContent.includes("O que identificamos")); h.scrollIntoView({ block: "start" }); window.scrollBy(0, -90); }) });
await foto(p, "/painel/investimento", "06-investimento");
await foto(p, "/painel/plano", "07-plano");
await foto(p, "/painel/evolucao", "08-evolucao", { alto: 1250 });
// Análise real de site (example.com é domínio reservado para exemplos)
let r = await api(p, "/api/sites", "POST", { url: "https://example.com", autorizado: true });
const idSite = (await r.json()).id;
for (let i = 0; i < 60; i++) {
  const s = await (await api(p, `/api/sites/${idSite}`, "GET")).json();
  if (["concluida", "falhou"].includes(s.status ?? s.analise?.status)) break;
  await p.waitForTimeout(1000);
}
await foto(p, `/painel/sites/${idSite}`, "09-site");
await foto(p, `/painel/sites/${idSite}`, "10-site-achado", {
  antes: async (pg) => { const b = pg.getByText("Versões antigas do TLS ainda aceitas").first(); await b.click(); await pg.waitForTimeout(400); await b.evaluate((el) => { window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 110); }); },
});
await api(p, "/api/assistente", "POST", { pergunta: "Qual melhoria devo implementar primeiro?" });
await api(p, "/api/assistente", "POST", { pergunta: "O que é um firewall?" });
await foto(p, "/painel/assistente", "11-assistente");
await foto(p, "/painel/relatorios", "12-relatorios");
// Questionário: novo diagnóstico pré-preenchido a partir do anterior
r = await api(p, "/api/diagnosticos", "POST", { idEmpresa: 1, reaproveitar: true });
const idNovo = (await r.json()).id;
await foto(p, `/painel/diagnosticos/${idNovo}`, "03-questionario", {
  antes: async (pg) => {
    for (let i = 0; i < 6 && !(await pg.getByRole("button", { name: /O que significa/ }).count()); i++) {
      await pg.getByRole("button", { name: /Avançar/ }).click(); await pg.waitForTimeout(700);
    }
    const b = pg.getByRole("button", { name: /O que significa/ }).first();
    await b.click(); await pg.evaluate(() => window.scrollTo(0, 0)); await b.scrollIntoViewIfNeeded(); await pg.evaluate(() => window.scrollBy(0, 90));
  },
});
await api(p, "/api/assistente", "DELETE");
await demo.close();

// Tema claro
{
  const ctx = await contexto(true); const pc = await ctx.newPage();
  await entrar(pc, "demo@safeguard.local", process.env.DEMO_PASSWORD);
  await foto(pc, "/painel/diagnosticos/2", "13-resultado-claro");
  await ctx.close();
}

// Administração com conta temporária
{
  const ctx = await contexto(); const pa = await ctx.newPage();
  const email = `admin-doc-${randomUUID().slice(0, 6)}@exemplo.test`;
  const senha = `Doc-${randomUUID()}`;
  r = await api(pa, "/api/auth/cadastro", "POST", { nome: "Administrador (documento)", email, senha, aceite: true });
  if (r.status() !== 201) throw new Error("cadastro admin " + r.status());
  const db = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD ?? "", database: process.env.DB_NAME });
  await db.execute("UPDATE conta SET papel = 'admin' WHERE email = ?", [email]);
  await foto(pa, "/admin", "14-admin");
  await api(pa, "/api/admin/regras", "POST");
  await foto(pa, "/admin/regras", "15-admin-regras", { alto: 1250, antes: (pg) => pg.evaluate(() => { const h = [...document.querySelectorAll("h2,h3,h4,p,div")].find((e) => e.childElementCount === 0 && e.textContent.trim() === "Pesos das categorias"); h.scrollIntoView({ block: "start" }); window.scrollBy(0, -140); }) });
  await foto(pa, "/admin/configuracoes", "16-admin-config");
  await db.end();
  await ctx.close();
}
await browser.close();
