import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { erro, ok, rota } from "@/server/http";
import { decifrar } from "@/server/seguranca/cripto";
import { conferirCodigo } from "@/server/seguranca/totp";
import { promoverSessao } from "@/server/sessao";
import { codigo2faSchema } from "@/server/validacao";

export const POST = rota(
  { auth: "parcial", corpo: z.object({ codigo: codigo2faSchema }), limite: { chave: "2fa", maximo: 5, janelaMs: 10 * 60_000 } },
  async ({ usuario, corpo: { codigo }, ip }) => {
    const u = usuario!;
    if (u.segundoFatorOk) return ok({ proximo: "/painel" });
    const c = await um<{ totp_segredo: string | null }>("SELECT totp_segredo FROM conta WHERE id_conta = ? AND totp_ativo = TRUE", [u.id]);
    if (!c?.totp_segredo || !conferirCodigo(decifrar(c.totp_segredo), codigo)) {
      await auditar({ ator: u.id, acao: "2fa_falhou", ip });
      return erro(401, "Código inválido ou expirado.");
    }
    await promoverSessao(u);
    await executar("UPDATE conta SET ultimo_acesso = NOW() WHERE id_conta = ?", [u.id]);
    await auditar({ ator: u.id, acao: "login", detalhe: { segundoFator: true }, ip });
    return ok({ proximo: "/painel" });
  },
);
