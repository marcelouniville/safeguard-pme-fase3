import "server-only";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";

// Acesso ao MySQL. Todo SQL do sistema passa por aqui com parâmetros (?), nunca concatenado.

declare global {
   
  var __sgPool: Pool | undefined;
}

function criarPool(): Pool {
  return mysql.createPool({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3307),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "safeguard_pme",
    connectionLimit: 10,
    charset: "utf8mb4",
    timezone: "-03:00",
    dateStrings: false,
    multipleStatements: false,
    namedPlaceholders: false,
  });
}

export const pool: Pool = globalThis.__sgPool ?? (globalThis.__sgPool = criarPool());

export type Linha = RowDataPacket & Record<string, unknown>;
type Param = string | number | boolean | null | Date | Buffer;

export async function consultar<T = Linha>(sql: string, params: Param[] = []): Promise<T[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

export async function um<T = Linha>(sql: string, params: Param[] = []): Promise<T | null> {
  const rows = await consultar<T>(sql, params);
  return rows[0] ?? null;
}

export async function executar(sql: string, params: Param[] = []): Promise<ResultSetHeader> {
  const [res] = await pool.execute<ResultSetHeader>(sql, params);
  return res;
}

export interface Tx {
  consultar<T = Linha>(sql: string, params?: Param[]): Promise<T[]>;
  executar(sql: string, params?: Param[]): Promise<ResultSetHeader>;
  conexao: PoolConnection;
}

export async function transacao<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const conexao = await pool.getConnection();
  const tx: Tx = {
    conexao,
    async consultar<R>(sql: string, params: Param[] = []) {
      const [rows] = await conexao.execute<RowDataPacket[]>(sql, params);
      return rows as unknown as R[];
    },
    async executar(sql: string, params: Param[] = []) {
      const [res] = await conexao.execute<ResultSetHeader>(sql, params);
      return res;
    },
  };
  try {
    await conexao.beginTransaction();
    const r = await fn(tx);
    await conexao.commit();
    return r;
  } catch (e) {
    await conexao.rollback().catch(() => {});
    throw e;
  } finally {
    conexao.release();
  }
}

/** JSON do mysql2 já vem parseado; texto vindo de outra fonte é convertido. */
export function json<T>(v: unknown): T {
  return (typeof v === "string" ? JSON.parse(v) : v) as T;
}
