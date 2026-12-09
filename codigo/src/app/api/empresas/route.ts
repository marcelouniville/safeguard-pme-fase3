import { z } from "zod";
import { cookies } from "next/headers";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { COOKIE_EMPRESA, listarEmpresas } from "@/server/empresas";
import { erro, ok, rota } from "@/server/http";

const texto = (max: number, msg: string) => z.string().trim().min(2, msg).max(max).refine((s) => !/[<>]/.test(s), "Use apenas texto comum.");

export const GET = rota({}, async ({ usuario }) => ok({ empresas: await listarEmpresas(usuario!.id) }));

export const POST = rota(
  { corpo: z.object({ nome: texto(150, "Informe o nome da empresa."), segmento: texto(80, "Informe o segmento.") }),
    limite: { chave: "empresa", maximo: 20, janelaMs: 60 * 60_000 } },
  async ({ usuario, corpo, ip }) => {
    const u = usuario!;
    if (await um("SELECT 1 FROM empresa WHERE id_conta = ? AND nome = ?", [u.id, corpo.nome])) {
      return erro(409, "Você já cadastrou uma empresa com esse nome.");
    }
    const total = await um<{ n: number }>("SELECT COUNT(*) AS n FROM empresa WHERE id_conta = ?", [u.id]);
    if ((total?.n ?? 0) >= 50) return erro(409, "Limite de 50 empresas por conta.");
    const r = await executar("INSERT INTO empresa (id_conta, nome, segmento, numero_colaboradores) VALUES (?, ?, ?, 0)",
      [u.id, corpo.nome, corpo.segmento]);
    (await cookies()).set(COOKIE_EMPRESA, String(r.insertId), { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" });
    await auditar({ ator: u.id, acao: "empresa_criada", alvoTipo: "empresa", alvoId: r.insertId, ip });
    return ok({ id: r.insertId }, 201);
  },
);
