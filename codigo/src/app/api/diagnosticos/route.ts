import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { iniciarDiagnostico } from "@/server/diagnosticos";
import { ok, rota } from "@/server/http";

export const POST = rota(
  { corpo: z.object({ idEmpresa: z.number().int().positive(), reaproveitar: z.boolean().default(false) }),
    limite: { chave: "diag-novo", maximo: 30, janelaMs: 60 * 60_000 } },
  async ({ usuario, corpo, ip }) => {
    const id = await iniciarDiagnostico(corpo.idEmpresa, usuario!.id, corpo.reaproveitar);
    await auditar({ ator: usuario!.id, acao: "diagnostico_iniciado", alvoTipo: "diagnostico", alvoId: id, ip });
    return ok({ id }, 201);
  },
);
