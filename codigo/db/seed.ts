// Carga inicial: versão 1 das regras (publicada), conta administrativa e conta de demonstração.
// Uso: npm run db:seed   (idempotente: não duplica o que já existe)
import { hash } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";
import mysql from "mysql2/promise";
import { CATALOGO_INICIAL, validarCatalogo } from "../src/lib/catalogo";
import { gravarCatalogo, type Executor } from "../src/server/catalogo-carga";
import { semearDemonstracao } from "./seed-demo";

const OPCOES = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

async function main() {
  const erros = validarCatalogo(CATALOGO_INICIAL);
  if (erros.length) throw new Error("Catálogo inconsistente:\n" + erros.join("\n"));

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST ?? "127.0.0.1", port: Number(process.env.DB_PORT ?? 3307),
    user: process.env.DB_USER ?? "root", password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "safeguard_pme", charset: "utf8mb4",
  });
  const db: Executor = {
    async consultar(sql, params = []) { const [r] = await conn.execute(sql, params as never[]); return r as never[]; },
    async executar(sql, params = []) { const [r] = await conn.execute(sql, params as never[]); return r as never; },
  };

  const [versao] = await db.consultar<{ id_versao: number }>("SELECT id_versao FROM versao_regras WHERE numero = 1");
  if (!versao) {
    await conn.beginTransaction();
    const v = await db.executar("INSERT INTO versao_regras (numero, descricao) VALUES (1, ?)",
      ["Regras iniciais da Fase 3: 10 etapas, 9 categorias, pesos por contexto e recomendações com faixas de custo."]);
    await gravarCatalogo(db, v.insertId, CATALOGO_INICIAL);
    await db.executar("UPDATE versao_regras SET status = 'publicada', publicada_em = NOW() WHERE id_versao = ?", [v.insertId]);
    await conn.commit();
    console.log(`Versão 1 das regras publicada (${CATALOGO_INICIAL.perguntas.length} perguntas, ${CATALOGO_INICIAL.recomendacoes.length} recomendações).`);
  } else {
    console.log("Versão 1 das regras já existe.");
  }

  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@safeguard.local").toLowerCase();
  const [admin] = await db.consultar("SELECT id_conta FROM conta WHERE email = ?", [adminEmail]);
  if (!admin) {
    const senha = process.env.ADMIN_PASSWORD || randomBytes(12).toString("base64url") + "#9";
    await db.executar("INSERT INTO conta (nome, email, senha_hash, papel) VALUES (?, ?, ?, 'admin')",
      ["Administrador", adminEmail, await hash(senha, OPCOES)]);
    console.log(`Conta administrativa criada: ${adminEmail}${process.env.ADMIN_PASSWORD ? " (senha do .env)" : ` / senha gerada: ${senha}`}`);
  }

  const demoEmail = "demo@safeguard.local";
  const [demo] = await db.consultar<{ id_conta: number }>("SELECT id_conta FROM conta WHERE email = ?", [demoEmail]);
  let idDemo = demo?.id_conta;
  if (!idDemo) {
    const senha = process.env.DEMO_PASSWORD || "Demo-" + randomBytes(6).toString("base64url") + "7";
    const r = await db.executar("INSERT INTO conta (nome, email, senha_hash, demonstracao) VALUES (?, ?, ?, TRUE)",
      ["Conta de demonstração", demoEmail, await hash(senha, OPCOES)]);
    idDemo = r.insertId;
    console.log(`Conta de demonstração criada: ${demoEmail}${process.env.DEMO_PASSWORD ? " (senha do .env)" : ` / senha: ${senha}`}`);
  }
  await semearDemonstracao(db, idDemo);
  await conn.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
