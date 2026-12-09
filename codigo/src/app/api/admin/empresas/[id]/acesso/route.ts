import { z } from "zod";
import { detalheEmpresa } from "@/server/admin";
import { auditar } from "@/server/auditoria";
import { idDaRota, ok, rota } from "@/server/http";

const corpo = z.object({ justificativa: z.string().trim().min(15, "Descreva o motivo do acesso (mín. 15 caracteres).").max(500) });

/** Acesso a dados de uma empresa: exige justificativa e fica registrado na auditoria, que não pode ser apagada. */
export const POST = rota({ auth: "admin", corpo, limite: { chave: "admin-acesso", maximo: 30, janelaMs: 60 * 60_000 } },
  async ({ req, usuario, corpo: { justificativa }, ip }) => {
    const id = idDaRota(req, 1);
    const d = await detalheEmpresa(id);
    await auditar({ ator: usuario!.id, acao: "admin_acesso_empresa", alvoTipo: "empresa", alvoId: id, justificativa, ip });
    return ok(d);
  });
