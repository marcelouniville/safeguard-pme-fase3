import { auditar } from "@/server/auditoria";
import { ok, rota } from "@/server/http";
import { encerrarOutrasSessoes } from "@/server/sessao";

// Encerra todas as sessões da conta, menos a atual.
export const DELETE = rota({ limite: { chave: "sessoes", maximo: 10, janelaMs: 60 * 60_000 } }, async ({ usuario, ip }) => {
  await encerrarOutrasSessoes(usuario!.id, usuario!.idSessao);
  await auditar({ ator: usuario!.id, acao: "sessoes_encerradas", alvoTipo: "conta", alvoId: usuario!.id, ip });
  return ok({ encerradas: true });
});
