import { consultar, json, um } from "@/server/db";
import { erro, idDaRota, ok, rota } from "@/server/http";

export const GET = rota({}, async ({ req, usuario }) => {
  const id = idDaRota(req);
  const a = await um<Record<string, unknown>>(
    `SELECT id_analise, url, host, status, progresso, etapa, criada_em, iniciada_em, concluida_em, pontuacao, nivel_risco, resumo, erro
       FROM analise_site WHERE id_analise = ? AND id_conta = ?`, [id, usuario!.id]);
  if (!a) return erro(404, "Análise não encontrada.");
  const verificacoes = a.status === "concluida"
    ? (await consultar<Record<string, unknown>>(
        "SELECT grupo, codigo, titulo, resultado, confirmado, peso, explicacao, impacto, recomendacao, responsavel, evidencia FROM verificacao_site WHERE id_analise = ? ORDER BY id_verificacao",
        [id])).map((v) => ({ ...v, confirmado: Boolean(v.confirmado), peso: Number(v.peso), evidencia: json(v.evidencia) }))
    : [];
  return ok({ ...a, resumo: a.resumo ? json(a.resumo) : null, verificacoes });
});
