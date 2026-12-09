import { ListChecks } from "lucide-react";
import { LinhaDoTempo, type ItemPlano } from "@/components/plano/linha-do-tempo";
import { BotaoLink, CabecalhoPagina, EstadoVazio, SeloDemonstracao } from "@/components/ui";
import { dataBr } from "@/lib/utils";
import { consultar } from "@/server/db";
import { ultimoConcluido } from "@/server/diagnosticos";
import { empresaAtual } from "@/server/empresas";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Plano de ação" };

export default async function Plano() {
  const u = await exigirUsuario();
  const { atual } = await empresaAtual(u.id);
  const ultimo = atual ? await ultimoConcluido(atual.id_empresa, u.id) : null;
  if (!ultimo) {
    return (
      <>
        <CabecalhoPagina titulo="Plano de ação" />
        <EstadoVazio icone={ListChecks} titulo="Ainda não há plano" descricao="O plano de ação nasce de um diagnóstico concluído."
          acao={<BotaoLink href="/painel/diagnosticos">Ir para o diagnóstico</BotaoLink>} />
      </>
    );
  }
  const linhas = await consultar<{ id_plano_item: number; codigo: string; periodo: ItemPlano["periodo"]; status: string; observacao: string | null }>(
    `SELECT pi.id_plano_item, r.codigo, pi.periodo, pi.status, pi.observacao FROM plano_item pi
       JOIN recomendacao r ON r.id_recomendacao = pi.id_recomendacao
      WHERE pi.id_diagnostico = ? AND pi.selecionado = TRUE ORDER BY pi.id_plano_item`, [ultimo.linha.id_diagnostico]);
  const recs = new Map(ultimo.retrato.recomendacoes.map((a) => [a.rec.codigo, a]));
  const itens: ItemPlano[] = linhas.flatMap((l) => {
    const a = recs.get(l.codigo);
    if (!a) return [];
    return [{
      id: l.id_plano_item, codigo: l.codigo, titulo: a.rec.titulo, periodo: l.periodo, status: l.status, observacao: l.observacao,
      prioridade: a.prioridade, prazoDias: a.rec.prazoDias, especialista: a.rec.requerEspecialista, custoInicial: a.custo.inicial,
      gratuito: a.custo.gratuito, dependencias: a.rec.dependencias.flatMap((d) => (recs.has(d) ? [recs.get(d)!.rec.titulo] : [])),
    }];
  });
  return (
    <>
      <CabecalhoPagina titulo="Plano de ação" extra={atual?.demonstracao ? <SeloDemonstracao /> : undefined}
        descricao={`Melhorias escolhidas a partir do diagnóstico de ${dataBr(ultimo.linha.concluido_em)}. Atualize o status conforme avança; mude a seleção em Plano de investimento.`}
        acoes={<BotaoLink href="/painel/investimento" variante="secundaria">Alterar seleção</BotaoLink>} />
      {itens.length === 0 ? <EstadoVazio icone={ListChecks} titulo="Nenhuma melhoria selecionada" descricao="Escolha as melhorias no Plano de investimento." /> : <LinhaDoTempo itens={itens} />}
    </>
  );
}
