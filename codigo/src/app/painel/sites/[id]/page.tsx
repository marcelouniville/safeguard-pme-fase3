import { notFound } from "next/navigation";
import { ResultadoSite } from "@/components/sites/resultado-site";
import { BotaoLink, CabecalhoPagina } from "@/components/ui";
import { consultar, json, um } from "@/server/db";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Análise de website" };

export default async function PaginaSite({ params }: PageProps<"/painel/sites/[id]">) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const a = await um<Record<string, unknown>>(
    `SELECT id_analise, url, host, status, progresso, etapa, criada_em, iniciada_em, concluida_em, pontuacao, nivel_risco, resumo, erro
       FROM analise_site WHERE id_analise = ? AND id_conta = ?`, [id, u.id]);
  if (!a) notFound();
  const verificacoes = a.status === "concluida"
    ? (await consultar<Record<string, unknown>>(
        "SELECT grupo, codigo, titulo, resultado, confirmado, peso, explicacao, impacto, recomendacao, responsavel, evidencia FROM verificacao_site WHERE id_analise = ? ORDER BY id_verificacao", [id]))
        .map((v) => ({ ...v, confirmado: Boolean(v.confirmado), peso: Number(v.peso), evidencia: json(v.evidencia) }))
    : [];
  // Datas viram texto para atravessar a fronteira servidor → cliente.
  const dados = JSON.parse(JSON.stringify({ ...a, resumo: a.resumo ? json(a.resumo) : null, verificacoes }));
  return (
    <>
      <CabecalhoPagina titulo={String(a.host)} descricao={String(a.url)} acoes={<BotaoLink href="/painel/sites" variante="secundaria">Nova análise</BotaoLink>} />
      <ResultadoSite inicial={dados} />
    </>
  );
}
