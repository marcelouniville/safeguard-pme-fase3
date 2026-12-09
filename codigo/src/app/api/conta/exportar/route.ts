import { NextResponse } from "next/server";
import { auditar } from "@/server/auditoria";
import { consultar, json } from "@/server/db";
import { rota } from "@/server/http";

// Portabilidade (LGPD art. 18, V): tudo o que a conta guardou, em JSON. Sem hashes nem segredos.
export const GET = rota({ limite: { chave: "exportar", maximo: 5, janelaMs: 60 * 60_000 } }, async ({ usuario, ip }) => {
  const id = usuario!.id;
  const [conta] = await consultar("SELECT nome, email, criado_em, totp_ativo FROM conta WHERE id_conta = ?", [id]);
  const empresas = await consultar("SELECT id_empresa, nome, segmento, numero_colaboradores, criada_em FROM empresa WHERE id_conta = ?", [id]);
  const diagnosticos = (await consultar<Record<string, unknown>>(
    `SELECT d.id_diagnostico, d.id_empresa, d.status, d.iniciado_em, d.concluido_em, d.pontuacao, d.faixa, d.nivel_risco, d.resultado
       FROM diagnostico d JOIN empresa e ON e.id_empresa = d.id_empresa WHERE e.id_conta = ?`, [id])).map((d) => ({ ...d, resultado: d.resultado ? json(d.resultado) : null }));
  const respostas = await consultar(
    `SELECT r.id_diagnostico, p.codigo AS pergunta, r.valor FROM resposta r JOIN pergunta p ON p.id_pergunta = r.id_pergunta
       JOIN diagnostico d ON d.id_diagnostico = r.id_diagnostico JOIN empresa e ON e.id_empresa = d.id_empresa WHERE e.id_conta = ?`, [id]);
  const plano = await consultar(
    `SELECT pi.id_diagnostico, rc.codigo AS recomendacao, pi.selecionado, pi.periodo, pi.status, pi.observacao FROM plano_item pi
       JOIN recomendacao rc ON rc.id_recomendacao = pi.id_recomendacao JOIN diagnostico d ON d.id_diagnostico = pi.id_diagnostico
       JOIN empresa e ON e.id_empresa = d.id_empresa WHERE e.id_conta = ?`, [id]);
  const sites = await consultar("SELECT id_analise, url, autorizacao_em, criada_em, status, pontuacao, nivel_risco FROM analise_site WHERE id_conta = ?", [id]);
  await auditar({ ator: id, acao: "dados_exportados", alvoTipo: "conta", alvoId: id, ip });
  return new NextResponse(JSON.stringify({ exportadoEm: new Date().toISOString(), conta, empresas, diagnosticos, respostas, plano, sites }, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="safeguard-meus-dados.json"', "cache-control": "no-store" },
  });
});
