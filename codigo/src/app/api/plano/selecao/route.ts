import { z } from "zod";
import { transacao } from "@/server/db";
import { diagnosticoDaConta } from "@/server/diagnosticos";
import { erro, ok, rota } from "@/server/http";

// Grava a seleção do simulador no plano de ação do diagnóstico (só do dono).
export const PUT = rota(
  { corpo: z.object({ idDiagnostico: z.number().int().positive(), codigos: z.array(z.string().max(40)).max(100) }),
    limite: { chave: "plano-selecao", maximo: 60, janelaMs: 60 * 60_000 } },
  async ({ usuario, corpo }) => {
    const d = await diagnosticoDaConta(corpo.idDiagnostico, usuario!.id);
    if (d.status !== "concluido") return erro(409, "O plano só existe para diagnóstico concluído.");
    await transacao(async (tx) => {
      await tx.executar(
        `UPDATE plano_item pi JOIN recomendacao r ON r.id_recomendacao = pi.id_recomendacao
            SET pi.selecionado = (FIND_IN_SET(r.codigo, ?) > 0) WHERE pi.id_diagnostico = ?`,
        [corpo.codigos.filter((c) => /^[a-z0-9_]+$/.test(c)).join(","), corpo.idDiagnostico]);
    });
    return ok({ salvo: true });
  },
);
