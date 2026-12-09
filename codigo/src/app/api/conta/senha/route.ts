import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { erro, ok, rota } from "@/server/http";
import { conferirSenha, gerarHashSenha, problemaNaSenha } from "@/server/seguranca/senha";
import { encerrarOutrasSessoes } from "@/server/sessao";
import { senhaSchema } from "@/server/validacao";

export const PUT = rota(
  { corpo: z.object({ atual: senhaSchema, nova: z.string().max(128) }), limite: { chave: "senha", maximo: 5, janelaMs: 15 * 60_000 } },
  async ({ usuario, corpo, ip }) => {
    const u = usuario!;
    if (u.demonstracao) return erro(403, "A senha da conta de demonstração não pode ser alterada.");
    const c = await um<{ senha_hash: string }>("SELECT senha_hash FROM conta WHERE id_conta = ?", [u.id]);
    if (!c || !(await conferirSenha(c.senha_hash, corpo.atual))) return erro(401, "Senha atual incorreta.");
    const problema = problemaNaSenha(corpo.nova, u.email);
    if (problema) return erro(422, problema, { campos: { nova: problema } });
    await executar("UPDATE conta SET senha_hash = ? WHERE id_conta = ?", [await gerarHashSenha(corpo.nova), u.id]);
    await encerrarOutrasSessoes(u.id, u.idSessao);
    await auditar({ ator: u.id, acao: "senha_alterada", ip });
    return ok({ alterada: true });
  },
);
