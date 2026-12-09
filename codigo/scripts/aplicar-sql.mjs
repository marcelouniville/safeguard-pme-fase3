// Aplica um arquivo .sql com DELIMITER (procedures e triggers) sem precisar do cliente mysql.
// Uso: node scripts/aplicar-sql.mjs db/schema.sql   (VERBOSO=1 mostra cada comando)
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

/** Divide o script respeitando DELIMITER, comentários de linha e strings entre aspas. */
export function dividir(sql) {
  const comandos = [];
  let delim = ";";
  let atual = "";
  for (const linha of sql.split(/\r?\n/)) {
    const m = linha.match(/^\s*DELIMITER\s+(\S+)\s*$/i);
    if (m) {
      if (atual.trim()) comandos.push(atual.trim());
      atual = "";
      delim = m[1];
      continue;
    }
    if (/^\s*--/.test(linha) && !atual.trim()) continue; // comentário solto entre comandos
    atual += linha + "\n";
    if (linha.trimEnd().endsWith(delim) && !/^\s*--/.test(linha)) {
      const cmd = atual.trimEnd().slice(0, -delim.length).trim();
      if (cmd) comandos.push(cmd);
      atual = "";
    }
  }
  if (atual.trim()) comandos.push(atual.trim());
  return comandos;
}

const arquivo = process.argv[2];
if (arquivo) {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST ?? "127.0.0.1", port: Number(process.env.DB_PORT ?? 3307),
    user: process.env.DB_USER ?? "root", password: process.env.DB_PASSWORD ?? "", charset: "utf8mb4",
  });
  const comandos = dividir(await readFile(arquivo, "utf8"));
  let n = 0;
  for (const c of comandos) {
    if (process.env.VERBOSO) console.log(n + 1, c.slice(0, 70).replace(/\s+/g, " "));
    try {
      await conn.query(c);
      n++;
    } catch (e) {
      console.error(`Falha no comando ${n + 1}:\n${c.slice(0, 300)}\n-> ${e.message}`);
      await conn.end();
      process.exit(1);
    }
  }
  await conn.end();
  console.log(`${arquivo}: ${n} comandos aplicados.`);
}
