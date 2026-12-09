import { z } from "zod";
import { executar, um } from "@/server/db";
import { erro, idDaRota, ok, rota } from "@/server/http";

// Atualiza um item do plano de ação: status, seleção ou observação. Só do dono.
export const PATCH = rota(
  { corpo: z.object({
      status: z.enum(["pendente", "planejada", "em_andamento", "implementada", "validada"]).optional(),
      selecionado: z.boolean().optional(),
      observacao: z.string().trim().max(500).optional(),
    }), limite: { chave: "plano", maximo: 300, janelaMs: 60 * 60_000 } },
  async ({ req, usuario, corpo }) => {
    const id = idDaRota(req);
    const item = await um<{ id_plano_item: number }>(
      `SELECT pi.id_plano_item FROM plano_item pi JOIN diagnostico d ON d.id_diagnostico = pi.id_diagnostico
         JOIN empresa e ON e.id_empresa = d.id_empresa WHERE pi.id_plano_item = ? AND e.id_conta = ?`, [id, usuario!.id]);
    if (!item) return erro(404, "Item do plano não encontrado.");
    const sets: string[] = [];
    const params: (string | number | boolean)[] = [];
    if (corpo.status) { sets.push("status = ?"); params.push(corpo.status); }
    if (corpo.selecionado !== undefined) { sets.push("selecionado = ?"); params.push(corpo.selecionado); }
    if (corpo.observacao !== undefined) { sets.push("observacao = ?"); params.push(corpo.observacao); }
    if (!sets.length) return erro(422, "Nada para atualizar.");
    await executar(`UPDATE plano_item SET ${sets.join(", ")} WHERE id_plano_item = ?`, [...params, id]);
    return ok({ atualizado: true });
  },
);
