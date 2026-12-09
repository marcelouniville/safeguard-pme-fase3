// Teste de integração ponta a ponta contra o servidor rodando (npm run dev / start).
// Cria uma conta descartável, exercita isolamento, 2FA, diagnóstico, exportação e exclusão, e apaga a conta no fim.
// Uso: node scripts/teste-integracao.mjs [http://localhost:3100]
import { randomUUID } from "node:crypto";
import { TOTP } from "otpauth";
import mysql from "mysql2/promise";

const BASE = process.argv[2] ?? process.env.APP_URL ?? "http://localhost:3100";
let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✓" : "✗"} ${msg}`); if (!cond) falhas++; };

function cliente() {
  const jar = new Map();
  return async function req(caminho, metodo = "GET", corpo, extra = {}) {
    const r = await fetch(BASE + caminho, {
      method: metodo, redirect: "manual",
      headers: { origin: BASE, "content-type": "application/json", cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...extra },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    for (const c of r.headers.getSetCookie()) {
      const [par] = c.split(";");
      const i = par.indexOf("=");
      const v = par.slice(i + 1);
      if (v) jar.set(par.slice(0, i), v); else jar.delete(par.slice(0, i));
    }
    const tipo = r.headers.get("content-type") ?? "";
    return { status: r.status, corpo: tipo.includes("json") ? await r.json() : await r.text(), headers: r.headers };
  };
}

const email = `teste-${randomUUID().slice(0, 8)}@exemplo.test`;
const senha = `Tst-${randomUUID()}`;
const a = cliente();
const intruso = cliente();

// 1. Cadastro e proteção básica
let r = await a("/api/auth/cadastro", "POST", { nome: "Conta de Teste", email, senha, aceite: true });
ok(r.status === 201, `cadastro (${r.status})`);
r = await a("/api/auth/cadastro", "POST", { nome: "Outra", email: `x${email}`, senha: "123456", aceite: true });
ok(r.status === 422, `senha fraca recusada (${r.status})`);
r = await a("/api/empresas", "POST", { nome: "Empresa X", segmento: "Teste" }, { origin: "https://atacante.example" });
ok(r.status === 403, `CSRF: origem externa recusada (${r.status})`);

// 2. Empresa e diagnóstico
r = await a("/api/empresas", "POST", { nome: "Empresa de Teste", segmento: "Serviços" });
ok(r.status === 201 || r.status === 200, `empresa criada (${r.status})`);
const idEmpresa = r.corpo.id;
r = await a("/api/diagnosticos", "POST", { idEmpresa, reaproveitar: false });
ok(r.status === 201 || r.status === 200, `diagnóstico iniciado (${r.status})`);
const idDiag = r.corpo.id;
r = await a(`/api/diagnosticos/${idDiag}/respostas`, "PUT", { etapa: 1, respostas: { empresa_nome: "Empresa de Teste", nao_existe: ["x"] } });
ok(r.status === 422, `pergunta inexistente recusada (${r.status})`);
r = await a(`/api/diagnosticos/${idDiag}/concluir`, "POST");
ok(r.status === 422 || r.status === 409, `conclusão com pendências recusada (${r.status})`);

// 3. Isolamento entre contas
const email2 = `teste-${randomUUID().slice(0, 8)}@exemplo.test`;
await intruso("/api/auth/cadastro", "POST", { nome: "Intruso", email: email2, senha, aceite: true });
r = await intruso(`/api/diagnosticos/${idDiag}/respostas`);
ok(r.status === 404, `outra conta não lê o diagnóstico (${r.status})`);
r = await intruso("/api/diagnosticos", "POST", { idEmpresa, reaproveitar: false });
ok(r.status === 404, `outra conta não cria diagnóstico na empresa alheia (${r.status})`);

// 4. 2FA
r = await a("/api/conta/2fa", "POST");
ok(r.status === 200 && r.corpo.chaveManual, "QR code de 2FA gerado");
const totp = new TOTP({ secret: r.corpo.chaveManual, digits: 6, period: 30 });
r = await a("/api/conta/2fa/ativar", "POST", { codigo: "000000" });
ok(r.status === 401, `código errado não ativa (${r.status})`);
r = await a("/api/conta/2fa/ativar", "POST", { codigo: totp.generate() });
ok(r.status === 200, `2FA ativado (${r.status})`);
await a("/api/auth/sair", "POST");
r = await a("/api/auth/entrar", "POST", { email, senha });
ok(r.corpo.proximo === "/entrar/verificacao", "login pede o segundo fator");
r = await a("/api/conta/exportar");
ok(r.status === 401, `sessão parcial não acessa dados (${r.status})`);
r = await a("/api/auth/verificacao", "POST", { codigo: totp.generate() });
ok(r.status === 200, `segundo fator aceito (${r.status})`);

// 5. Exportação (sem segredos)
r = await a("/api/conta/exportar");
const texto = JSON.stringify(r.corpo);
ok(r.status === 200 && texto.includes("Empresa de Teste"), "exportação traz os dados da conta");
ok(!/senha_hash|totp_segredo|argon2/.test(texto), "exportação não traz hash nem segredo");

// 6. Assistente (sem chave de IA responde por regras, com a fonte declarada)
r = await a("/api/assistente", "POST", { pergunta: "O que é um firewall?" });
ok(r.status === 200 && ["regras", "ia"].includes(r.corpo.fonte) && r.corpo.texto.length > 20, `assistente responde com fonte (${r.status}, ${r.corpo.fonte})`);
r = await a("/api/assistente", "POST", { pergunta: "x".repeat(1001) });
ok(r.status === 422, `pergunta longa demais recusada (${r.status})`);
r = await a("/api/assistente");
ok(r.status === 200 && r.corpo.mensagens.length === 2, "conversa gravada no histórico");
r = await intruso("/api/assistente");
ok(r.status === 200 && r.corpo.mensagens.length === 0, "histórico de outra conta não aparece");

// 7. Administração: conta auxiliar promovida direto no banco local (só no teste)
r = await intruso("/api/admin/config", "PUT", { chave: "analise_sites", valor: false });
ok(r.status === 403, `usuário comum não acessa a administração (${r.status})`);
const db = await mysql.createConnection({ host: process.env.DB_HOST ?? "127.0.0.1", port: Number(process.env.DB_PORT ?? 3307),
  user: process.env.DB_USER ?? "root", password: process.env.DB_PASSWORD ?? "", database: process.env.DB_NAME ?? "safeguard_pme" });
await db.execute("UPDATE conta SET papel = 'admin' WHERE email = ?", [email2]);
const adm = intruso;
r = await adm("/api/admin/config", "PUT", { chave: "analise_sites", valor: false });
ok(r.status === 200, `admin desliga o analisador (${r.status})`);
r = await a("/api/sites", "POST", { url: "https://example.com", autorizado: true });
ok(r.status === 503, `flag desligada bloqueia a análise (${r.status})`);
r = await adm("/api/admin/config", "PUT", { chave: "analise_sites", valor: true });
ok(r.status === 200, "analisador religado");
r = await adm("/api/admin/config", "PUT", { chave: "retencao_analises_dias", valor: 5 });
ok(r.status === 422, `retenção fora da faixa recusada (${r.status})`);
r = await adm(`/api/admin/empresas/${idEmpresa}/acesso`, "POST", { justificativa: "curto" });
ok(r.status === 422, `acesso a empresa sem motivo suficiente recusado (${r.status})`);
r = await adm(`/api/admin/empresas/${idEmpresa}/acesso`, "POST", { justificativa: "Teste automatizado de acesso justificado" });
ok(r.status === 200 && r.corpo.nome === "Empresa de Teste", `acesso justificado devolve os dados (${r.status})`);
const [[aud]] = await db.execute("SELECT justificativa FROM auditoria WHERE acao = 'admin_acesso_empresa' AND alvo_id = ? ORDER BY id_auditoria DESC LIMIT 1", [idEmpresa]);
ok(aud?.justificativa === "Teste automatizado de acesso justificado", "acesso registrado na auditoria com o motivo");
let apagou = true;
try { await db.execute("DELETE FROM auditoria WHERE acao = 'admin_acesso_empresa' AND alvo_id = ?", [idEmpresa]); } catch { apagou = false; }
ok(!apagou, "o banco recusa apagar registro de auditoria");
r = await adm("/api/admin/regras", "POST");
ok(r.status === 201, `rascunho de regras criado (${r.status})`);
const idRasc = r.corpo.id;
r = await adm("/api/admin/regras", "POST");
ok(r.status === 409, `segundo rascunho recusado (${r.status})`);
r = await adm(`/api/admin/regras/${idRasc}`, "PATCH", { recomendacoes: [{ codigo: "backup_automatizado", prioridadeBase: "alta", inicialMin: 900, inicialMax: 100 }] });
ok(r.status === 422, `faixa de custo invertida recusada (${r.status})`);
r = await adm(`/api/admin/regras/${idRasc}`, "PATCH", { categorias: [{ codigo: "backup", peso: 2.5 }] });
ok(r.status === 200, `peso ajustado no rascunho (${r.status})`);
const [[vig]] = await db.execute("SELECT c.peso FROM categoria c JOIN versao_regras v ON v.id_versao = c.id_versao WHERE v.status = 'publicada' AND c.codigo = 'backup'");
ok(Number(vig.peso) !== 2.5, "versão publicada não foi alterada pelo rascunho");
let mudou = true;
try { await db.execute("UPDATE categoria c JOIN versao_regras v ON v.id_versao = c.id_versao SET c.peso = 9 WHERE v.status = 'publicada'"); } catch { mudou = false; }
ok(!mudou, "o banco recusa alterar regra publicada");
r = await adm(`/api/admin/regras/${idRasc}`, "DELETE");
ok(r.status === 200, `rascunho descartado (${r.status})`);
r = await adm(`/api/admin/usuarios/${(await db.execute("SELECT id_conta FROM conta WHERE email = ?", [email]))[0][0].id_conta}`, "PATCH", { acao: "desativar", justificativa: "Teste automatizado" });
ok(r.status === 200, `admin desativa conta (${r.status})`);
r = await a("/api/conta/exportar");
ok(r.status === 401, `conta desativada perde a sessão (${r.status})`);
await db.execute("UPDATE conta SET ativo = TRUE WHERE email = ?", [email]);
await db.execute("UPDATE conta SET papel = 'usuario' WHERE email = ?", [email2]);
await db.end();
r = await a("/api/auth/entrar", "POST", { email, senha });
r = await a("/api/auth/verificacao", "POST", { codigo: totp.generate() });

// 8. Exclusão
r = await a("/api/conta/excluir", "POST", { senha, confirmacao: "errado" });
ok(r.status === 422, `exclusão sem confirmação recusada (${r.status})`);
r = await a("/api/conta/excluir", "POST", { senha, confirmacao: "EXCLUIR" });
ok(r.status === 200, `conta excluída (${r.status})`);
r = await a("/api/auth/entrar", "POST", { email, senha });
ok(r.status === 401, `conta excluída não entra (${r.status})`);
r = await intruso("/api/conta/excluir", "POST", { senha, confirmacao: "EXCLUIR" });
ok(r.status === 200, "conta auxiliar removida");

console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
process.exit(falhas ? 1 : 0);
