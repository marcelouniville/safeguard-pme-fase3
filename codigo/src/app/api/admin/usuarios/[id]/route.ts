import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { erro, idDaRota, ok, rota } from "@/server/http";

const corpo = z.object({
  acao: z.enum(["ativar", "desativar", "tornar_admin", "tornar_usuario"]),
  justificativa: z.string().trim().min(10, "Explique o motivo (mín. 10 caracteres).").max(500),
});

export const PATCH = rota({ auth: "admin", corpo }, async ({ req, usuario, corpo: { acao, justificativa }, ip }) => {
  const id = idDaRota(req);
  if (id === usuario!.id) return erro(409, "Você não pode alterar o próprio acesso.");
  const alvo = await um<{ demonstracao: number }>("SELECT demonstracao FROM conta WHERE id_conta = ?", [id]);
  if (!alvo) return erro(404, "Conta não encontrada.");
  if (alvo.demonstracao) return erro(409, "A conta de demonstração não pode ser alterada.");
  if (acao === "ativar" || acao === "desativar") {
    await executar("UPDATE conta SET ativo = ? WHERE id_conta = ?", [acao === "ativar", id]);
    if (acao === "desativar") await executar("DELETE FROM sessao WHERE id_conta = ?", [id]);
  } else {
    await executar("UPDATE conta SET papel = ? WHERE id_conta = ?", [acao === "tornar_admin" ? "admin" : "usuario", id]);
    await executar("DELETE FROM sessao WHERE id_conta = ?", [id]); // novo papel vale a partir do próximo login
  }
  await auditar({ ator: usuario!.id, acao: `admin_${acao}`, alvoTipo: "conta", alvoId: id, justificativa, ip });
  return ok({ feito: true });
});
