import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { lerConfig } from "@/server/config";
import { executar, um } from "@/server/db";
import { erro, ok, rota } from "@/server/http";
import { gerarHashSenha, problemaNaSenha } from "@/server/seguranca/senha";
import { criarSessao } from "@/server/sessao";
import { emailSchema, nomeSchema } from "@/server/validacao";

const corpo = z.object({
  nome: nomeSchema, email: emailSchema, senha: z.string().max(128),
  aceite: z.literal(true, { error: "É preciso aceitar a política de privacidade." }),
});

export const POST = rota(
  { auth: "nenhuma", corpo, limite: { chave: "cadastro", maximo: 5, janelaMs: 60 * 60_000, porIp: true } },
  async ({ corpo: { nome, email, senha }, ip }) => {
    if (!(await lerConfig()).cadastro_aberto) return erro(403, "Novos cadastros estão temporariamente fechados.");
    const problema = problemaNaSenha(senha, email);
    if (problema) return erro(422, problema, { campos: { senha: problema } });
    if (await um("SELECT 1 FROM conta WHERE email = ?", [email])) {
      return erro(409, "Já existe uma conta com este e-mail. Entre ou recupere o acesso.");
    }
    const r = await executar("INSERT INTO conta (nome, email, senha_hash) VALUES (?, ?, ?)", [nome, email, await gerarHashSenha(senha)]);
    await auditar({ ator: r.insertId, acao: "conta_criada", ip });
    await criarSessao(r.insertId, true);
    return ok({ proximo: "/painel" }, 201);
  },
);
