import { publicar } from "@/server/admin";
import { auditar } from "@/server/auditoria";
import { idDaRota, ok, rota } from "@/server/http";

export const POST = rota({ auth: "admin" }, async ({ req, usuario, ip }) => {
  const id = idDaRota(req, 1);
  const numero = await publicar(id);
  await auditar({ ator: usuario!.id, acao: "regras_publicadas", alvoTipo: "versao_regras", alvoId: id, detalhe: { numero }, ip });
  return ok({ numero });
});
