import { z } from "zod";
import { cookies } from "next/headers";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { erro, ok, rota } from "@/server/http";
import { conferirSenha } from "@/server/seguranca/senha";
import { COOKIE_SESSAO } from "@/server/sessao";
import { senhaSchema } from "@/server/validacao";

// LGPD: exclui empresas, diagnósticos, análises, conversas e relatórios; a conta fica anonimizada.
export const POST = rota(
  { corpo: z.object({ senha: senhaSchema, confirmacao: z.literal("EXCLUIR", { error: 'Digite EXCLUIR para confirmar.' }) }),
    limite: { chave: "excluir", maximo: 5, janelaMs: 60 * 60_000 } },
  async ({ usuario, corpo, ip }) => {
    const u = usuario!;
    if (u.demonstracao || u.papel === "admin") return erro(403, "Esta conta não pode ser excluída por aqui.");
    const c = await um<{ senha_hash: string }>("SELECT senha_hash FROM conta WHERE id_conta = ?", [u.id]);
    if (!c || !(await conferirSenha(c.senha_hash, corpo.senha))) return erro(401, "Senha incorreta.");
    await executar("CALL sp_excluir_dados_conta(?)", [u.id]);
    await auditar({ ator: u.id, acao: "conta_excluida", alvoTipo: "conta", alvoId: u.id, ip });
    (await cookies()).delete(COOKIE_SESSAO);
    return ok({ proximo: "/" });
  },
);
