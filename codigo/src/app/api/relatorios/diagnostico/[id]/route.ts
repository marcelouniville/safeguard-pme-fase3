import { auditar } from "@/server/auditoria";
import { retratoDe } from "@/server/diagnosticos";
import { executar } from "@/server/db";
import { erro, idDaRota, rota } from "@/server/http";
import { gerarPdf } from "@/server/pdf/relatorio";
import { dataBr } from "@/lib/utils";

export const runtime = "nodejs";

// PDF executivo ou técnico de um diagnóstico concluído, só do dono.
export const GET = rota({ limite: { chave: "pdf", maximo: 30, janelaMs: 60 * 60_000 } }, async ({ req, usuario, ip }) => {
  const id = idDaRota(req);
  const versao = req.nextUrl.searchParams.get("versao") === "tecnica" ? "tecnica" : "executiva";
  const { linha, retrato } = await retratoDe(id, usuario!.id);
  if (linha.status !== "concluido") return erro(409, "O relatório só existe para diagnóstico concluído.");
  const pdf = await gerarPdf(versao, retrato, linha.empresa, dataBr(linha.concluido_em));
  await executar("INSERT INTO relatorio_gerado (id_conta, tipo, id_referencia, versao) VALUES (?, 'diagnostico', ?, ?)", [usuario!.id, id, versao]);
  await auditar({ ator: usuario!.id, acao: "relatorio_gerado", alvoTipo: "diagnostico", alvoId: id, detalhe: { versao }, ip });
  const nome = `safeguard-${versao}-${dataBr(linha.concluido_em).replace(/\D/g, "") || id}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${nome}"`, "cache-control": "private, no-store" },
  });
});
