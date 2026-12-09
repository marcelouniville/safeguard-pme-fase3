import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { erro, ok, rota } from "@/server/http";
import { decifrar } from "@/server/seguranca/cripto";
import { conferirCodigo } from "@/server/seguranca/totp";
import { encerrarOutrasSessoes } from "@/server/sessao";
import { codigo2faSchema } from "@/server/validacao";

export const POST = rota(
  { corpo: z.object({ codigo: codigo2faSchema }), limite: { chave: "2fa-ativar", maximo: 10, janelaMs: 15 * 60_000 } },
  async ({ usuario, corpo, ip }) => {
    const u = usuario!;
    const c = await um<{ totp_segredo: string | null; totp_ativo: number }>("SELECT totp_segredo, totp_ativo FROM conta WHERE id_conta = ?", [u.id]);
    if (c?.totp_ativo) return erro(409, "A verificação em duas etapas já está ativa.");
    if (!c?.totp_segredo) return erro(409, "Gere o QR code antes de ativar.");
    if (!conferirCodigo(decifrar(c.totp_segredo), corpo.codigo)) return erro(401, "Código inválido. Confira o horário do celular.");
    await executar("UPDATE conta SET totp_ativo = TRUE WHERE id_conta = ?", [u.id]);
    await encerrarOutrasSessoes(u.id, u.idSessao);
    await auditar({ ator: u.id, acao: "2fa_ativado", ip });
    return ok({ ativo: true });
  },
);
