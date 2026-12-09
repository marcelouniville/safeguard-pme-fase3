import "server-only";
import { cookies } from "next/headers";
import { consultar, um } from "./db";
import { ErroHttp } from "./http";

export const COOKIE_EMPRESA = "sg_empresa";

export interface Empresa {
  id_empresa: number;
  nome: string;
  segmento: string;
  numero_colaboradores: number;
  demonstracao: number;
  criada_em: Date;
}

export function listarEmpresas(idConta: number): Promise<Empresa[]> {
  return consultar<Empresa>(
    "SELECT id_empresa, nome, segmento, numero_colaboradores, demonstracao, criada_em FROM empresa WHERE id_conta = ? ORDER BY criada_em",
    [idConta]);
}

/** Isolamento: toda leitura de empresa passa pelo dono. Sem dono = 404 (não revela que existe). */
export async function empresaDaConta(idEmpresa: number, idConta: number): Promise<Empresa> {
  const e = await um<Empresa>(
    "SELECT id_empresa, nome, segmento, numero_colaboradores, demonstracao, criada_em FROM empresa WHERE id_empresa = ? AND id_conta = ?",
    [idEmpresa, idConta]);
  if (!e) throw new ErroHttp(404, "Empresa não encontrada.");
  return e;
}

/** Empresa escolhida no seletor (cookie), conferida contra a conta; senão, a primeira. */
export async function empresaAtual(idConta: number): Promise<{ atual: Empresa | null; todas: Empresa[] }> {
  const todas = await listarEmpresas(idConta);
  const escolhida = Number((await cookies()).get(COOKIE_EMPRESA)?.value);
  return { atual: todas.find((e) => e.id_empresa === escolhida) ?? todas[0] ?? null, todas };
}
