import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { erro, ok, rota } from "@/server/http";
import { limitar, limparLimite } from "@/server/seguranca/limite";
import { conferirSenha } from "@/server/seguranca/senha";
import { criarSessao } from "@/server/sessao";
import { emailSchema, senhaSchema } from "@/server/validacao";

const corpo = z.object({ email: emailSchema, senha: senhaSchema });

export const POST = rota(
  { auth: "nenhuma", corpo, limite: { chave: "login", maximo: 20, janelaMs: 15 * 60_000, porIp: true } },
  async ({ corpo: { email, senha }, ip }) => {
    const porEmail = limitar(`login-email:${email}`, 5, 15 * 60_000);
    if (!porEmail.permitido) return erro(429, `Muitas tentativas para esta conta. Tente em ${porEmail.tenteEmSegundos} segundos.`);
    const conta = await um<{ id_conta: number; senha_hash: string; totp_ativo: number; ativo: number }>(
      "SELECT id_conta, senha_hash, totp_ativo, ativo FROM conta WHERE email = ?", [email]);
    const valida = await conferirSenha(conta?.ativo ? conta.senha_hash : null, senha);
    if (!conta || !valida) {
      await auditar({ ator: conta?.id_conta ?? null, acao: "login_falhou", ip });
      return erro(401, "E-mail ou senha incorretos.");
    }
    limparLimite(`login-email:${email}`);
    await criarSessao(conta.id_conta, !conta.totp_ativo);
    if (conta.totp_ativo) return ok({ proximo: "/entrar/verificacao" });
    await executar("UPDATE conta SET ultimo_acesso = NOW() WHERE id_conta = ?", [conta.id_conta]);
    await auditar({ ator: conta.id_conta, acao: "login", ip });
    return ok({ proximo: "/painel" });
  },
);
