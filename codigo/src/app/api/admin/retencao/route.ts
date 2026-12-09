import { auditar } from "@/server/auditoria";
import { lerConfig } from "@/server/config";
import { pool } from "@/server/db";
import { ok, rota } from "@/server/http";

export const POST = rota({ auth: "admin" }, async ({ usuario, ip }) => {
  const dias = (await lerConfig()).retencao_analises_dias;
  await pool.query("CALL sp_aplicar_retencao(?)", [dias]);
  await auditar({ ator: usuario!.id, acao: "retencao_aplicada", detalhe: { dias }, ip });
  return ok({ dias });
});
