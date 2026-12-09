import "server-only";
import type { Catalogo } from "@/lib/catalogo";
import { lerCatalogo } from "./catalogo-carga";
import { consultar, executar, um } from "./db";
import { ErroHttp } from "./http";

// Versões publicadas são imutáveis (gatilhos do banco), então podem ficar em memória.
const memoria = new Map<number, Promise<Catalogo>>();

const executor = {
  consultar: <T,>(sql: string, p: unknown[] = []) => consultar<T>(sql, p as never[]),
  executar: (sql: string, p: unknown[] = []) => executar(sql, p as never[]),
};

export async function versaoVigente(): Promise<{ id: number; numero: number }> {
  const v = await um<{ id_versao: number; numero: number }>("SELECT id_versao, numero FROM versao_regras WHERE status = 'publicada'");
  if (!v) throw new ErroHttp(503, "Nenhuma versão das regras está publicada. Rode a carga inicial (npm run db:seed).");
  return { id: v.id_versao, numero: v.numero };
}

export function catalogoDaVersao(idVersao: number): Promise<Catalogo> {
  let p = memoria.get(idVersao);
  if (!p) {
    p = lerCatalogo(executor, idVersao);
    memoria.set(idVersao, p);
    p.catch(() => memoria.delete(idVersao));
  }
  return p;
}

/** Rascunhos do admin mudam; nunca ficam na memória. */
export function esquecerCatalogo(idVersao: number) {
  memoria.delete(idVersao);
}
export { executor as executorPadrao };
