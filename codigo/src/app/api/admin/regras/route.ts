import { criarRascunho } from "@/server/admin";
import { auditar } from "@/server/auditoria";
import { ok, rota } from "@/server/http";

export const POST = rota({ auth: "admin" }, async ({ usuario, ip }) => {
  const id = await criarRascunho();
  await auditar({ ator: usuario!.id, acao: "regras_rascunho_criado", alvoTipo: "versao_regras", alvoId: id, ip });
  return ok({ id }, 201);
});
