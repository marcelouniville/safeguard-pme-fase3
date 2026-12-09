import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { erro, ok, rota } from "@/server/http";
import { cifrar, decifrar } from "@/server/seguranca/cripto";
import { conferirSenha } from "@/server/seguranca/senha";
import { conferirCodigo, novoSegredo, qrCodeDataUrl } from "@/server/seguranca/totp";
import { codigo2faSchema, senhaSchema } from "@/server/validacao";

/** Inicia a configuração: gera um segredo pendente (ainda não ativo) e devolve o QR code. */
export const POST = rota({ limite: { chave: "2fa-iniciar", maximo: 10, janelaMs: 60 * 60_000 } }, async ({ usuario }) => {
  const u = usuario!;
  if (u.totpAtivo) return erro(409, "A verificação em duas etapas já está ativa.");
  const segredo = novoSegredo();
  await executar("UPDATE conta SET totp_segredo = ? WHERE id_conta = ? AND totp_ativo = FALSE", [cifrar(segredo), u.id]);
  return ok({ qrCode: await qrCodeDataUrl(segredo, u.email), chaveManual: segredo });
});

/** Desativa: exige senha e um código válido. */
export const DELETE = rota(
  { corpo: z.object({ senha: senhaSchema, codigo: codigo2faSchema }), limite: { chave: "2fa-desativar", maximo: 5, janelaMs: 15 * 60_000 } },
  async ({ usuario, corpo, ip }) => {
    const u = usuario!;
    const c = await um<{ senha_hash: string; totp_segredo: string | null }>(
      "SELECT senha_hash, totp_segredo FROM conta WHERE id_conta = ? AND totp_ativo = TRUE", [u.id]);
    if (!c?.totp_segredo) return erro(409, "A verificação em duas etapas não está ativa.");
    if (!(await conferirSenha(c.senha_hash, corpo.senha)) || !conferirCodigo(decifrar(c.totp_segredo), corpo.codigo)) {
      return erro(401, "Senha ou código incorretos.");
    }
    await executar("UPDATE conta SET totp_ativo = FALSE, totp_segredo = NULL WHERE id_conta = ?", [u.id]);
    await auditar({ ator: u.id, acao: "2fa_desativado", ip });
    return ok({ ativo: false });
  },
);
