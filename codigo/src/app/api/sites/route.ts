import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { lerConfig } from "@/server/config";
import { executar, um } from "@/server/db";
import { erro, ok, rota } from "@/server/http";
import { enfileirar } from "@/server/scanner/executor";
import { ErroBloqueio, validarUrl } from "@/server/scanner/rede";

const corpo = z.object({
  url: z.string().trim().min(3, "Informe o endereço do site.").max(2048),
  autorizado: z.literal(true, { error: "Confirme que você tem autorização para avaliar este domínio." }),
});

export const POST = rota(
  { corpo, limite: { chave: "analise-site", maximo: 10, janelaMs: 60 * 60_000 } },
  async ({ usuario, corpo, ip }) => {
    if (!(await lerConfig()).analise_sites) return erro(503, "A análise de websites está desativada pelo administrador.");
    let alvo;
    try {
      alvo = validarUrl(corpo.url);
    } catch (e) {
      if (e instanceof ErroBloqueio) return erro(422, e.message, { campos: { url: e.message } });
      throw e;
    }
    const emAndamento = await um<{ n: number }>(
      "SELECT COUNT(*) AS n FROM analise_site WHERE id_conta = ? AND status IN ('fila', 'executando')", [usuario!.id]);
    if ((emAndamento?.n ?? 0) >= 2) return erro(429, "Aguarde as análises em andamento terminarem.");
    const r = await executar("INSERT INTO analise_site (id_conta, url, host, autorizacao_em) VALUES (?, ?, ?, NOW())",
      [usuario!.id, alvo.url.toString(), alvo.host]);
    await auditar({ ator: usuario!.id, acao: "analise_site_solicitada", alvoTipo: "analise_site", alvoId: r.insertId,
      detalhe: { host: alvo.host, autorizacaoConfirmada: true }, ip });
    await enfileirar(r.insertId);
    return ok({ id: r.insertId }, 202);
  },
);
