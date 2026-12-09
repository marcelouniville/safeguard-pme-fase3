import { auditar } from "@/server/auditoria";
import { concluirDiagnostico } from "@/server/diagnosticos";
import { idDaRota, ok, rota } from "@/server/http";

export const POST = rota({ limite: { chave: "concluir", maximo: 30, janelaMs: 60 * 60_000 } }, async ({ req, usuario, ip }) => {
  const id = idDaRota(req, 1);
  const r = await concluirDiagnostico(id, usuario!.id);
  await auditar({ ator: usuario!.id, acao: "diagnostico_concluido", alvoTipo: "diagnostico", alvoId: id,
    detalhe: { pontuacao: r.resultado.pontuacao, versaoRegras: r.resultado.versaoRegras }, ip });
  return ok({ id, pontuacao: r.resultado.pontuacao });
});
