import { ArrowDownRight, ArrowUpRight, Minus, TrendingUp } from "lucide-react";
import { ComparacaoCategorias, LinhaEvolucao } from "@/components/graficos";
import { BotaoLink, CabecalhoPagina, Cartao, EstadoVazio, SeloDemonstracao, TituloCartao, classeEntrada } from "@/components/ui";
import { cn, dataBr } from "@/lib/utils";
import { consultar } from "@/server/db";
import { diagnosticosDaEmpresa } from "@/server/diagnosticos";
import { empresaAtual } from "@/server/empresas";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Evolução de segurança" };

type LinhaComparacao = { codigo: string; item: string; anterior: number | null; atual: number | null; variacao: number | null };

function Variacao({ v }: { v: number | null }) {
  if (v === null) return <span className="text-texto-3">-</span>;
  const Ic = v > 0 ? ArrowUpRight : v < 0 ? ArrowDownRight : Minus;
  return <span className={cn("inline-flex items-center gap-0.5 font-medium", v > 0 ? "text-sucesso" : v < 0 ? "text-perigo" : "text-texto-3")}><Ic className="size-3.5" />{v > 0 ? `+${v}` : v}</span>;
}

export default async function Evolucao({ searchParams }: PageProps<"/painel/evolucao">) {
  const u = await exigirUsuario();
  const { atual } = await empresaAtual(u.id);
  const concluidos = atual ? (await diagnosticosDaEmpresa(atual.id_empresa, u.id)).filter((d) => d.status === "concluido") : [];
  if (concluidos.length < 2) {
    return (
      <>
        <CabecalhoPagina titulo="Evolução de segurança" />
        <EstadoVazio icone={TrendingUp} titulo={concluidos.length ? "Falta um segundo diagnóstico" : "Nenhum diagnóstico concluído"}
          descricao="A evolução compara diagnósticos concluídos da mesma empresa. Refaça a avaliação depois de implementar melhorias, partindo das respostas anteriores."
          acao={<BotaoLink href="/painel/diagnosticos">Ir para o diagnóstico</BotaoLink>} />
      </>
    );
  }
  // A lista vem do mais recente para o mais antigo; só se aceitam ids desta lista (dono já conferido).
  const ids = new Set(concluidos.map((d) => d.id_diagnostico));
  const sp = await searchParams;
  const pedidoA = Number(sp.a), pedidoB = Number(sp.b);
  const idA = ids.has(pedidoA) ? pedidoA : concluidos[1].id_diagnostico;
  let idB = ids.has(pedidoB) ? pedidoB : concluidos[0].id_diagnostico;
  if (idB === idA) idB = concluidos.find((d) => d.id_diagnostico !== idA)!.id_diagnostico;

  const resultado = await consultar<unknown>("CALL sp_comparar_diagnosticos(?, ?)", [idA, idB]);
  const linhas = (resultado[0] as unknown as LinhaComparacao[]).map((l) => ({ ...l, anterior: l.anterior === null ? null : Number(l.anterior), atual: l.atual === null ? null : Number(l.atual), variacao: l.variacao === null ? null : Number(l.variacao) }));
  const geral = linhas.find((l) => l.codigo === "geral")!;
  const categorias = linhas.filter((l) => l.codigo !== "geral");
  const porData = (id: number) => concluidos.find((d) => d.id_diagnostico === id)!;
  const [antes, depois] = [porData(idA), porData(idB)].sort((x, y) => +new Date(x.concluido_em!) - +new Date(y.concluido_em!));
  const serie = [...concluidos].reverse().map((d) => ({ data: dataBr(d.concluido_em), pontuacao: Number(d.pontuacao) }));
  const opcoes = concluidos.map((d) => <option key={d.id_diagnostico} value={d.id_diagnostico}>{dataBr(d.concluido_em)} · {d.pontuacao}/100</option>);

  return (
    <>
      <CabecalhoPagina titulo="Evolução de segurança" descricao={atual!.nome} extra={atual!.demonstracao ? <SeloDemonstracao /> : undefined} />
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Cartao><TituloCartao icone={TrendingUp} titulo="Pontuação geral ao longo do tempo" descricao={`${concluidos.length} diagnósticos concluídos`} /><div className="p-4"><LinhaEvolucao dados={serie} /></div></Cartao>
        <Cartao className="p-5">
          <form className="grid gap-3 sm:grid-cols-2" action="/painel/evolucao">
            <label className="text-sm text-texto-2">Comparar<select name="a" defaultValue={idA} className={cn(classeEntrada, "mt-1")}>{opcoes}</select></label>
            <label className="text-sm text-texto-2">com<select name="b" defaultValue={idB} className={cn(classeEntrada, "mt-1")}>{opcoes}</select></label>
            <button className="h-10 rounded-xl border border-borda text-sm hover:bg-cartao-2 sm:col-span-2">Atualizar comparação</button>
          </form>
          <div className="mt-6 flex items-end justify-between">
            <div><p className="text-xs text-texto-3">{dataBr(antes.concluido_em)}</p><p className="text-3xl font-semibold">{geral.anterior}</p></div>
            <div className="text-xl"><Variacao v={geral.variacao} /></div>
            <div className="text-right"><p className="text-xs text-texto-3">{dataBr(depois.concluido_em)}</p><p className="text-3xl font-semibold">{geral.atual}</p></div>
          </div>
          <p className="mt-3 text-sm text-texto-2">
            {geral.variacao! > 0 ? `A maturidade subiu ${geral.variacao} pontos entre os dois diagnósticos.` : geral.variacao! < 0 ? `A maturidade caiu ${-geral.variacao!} pontos entre os dois diagnósticos.` : "A pontuação geral não mudou."}
            {" "}Pontos críticos: {antes.criticos ?? "-"} → {depois.criticos ?? "-"}.
          </p>
        </Cartao>
      </div>
      <Cartao className="mt-4">
        <TituloCartao titulo="Comparação por categoria" descricao="Valores escritos sobre cada barra; a tabela abaixo traz os mesmos números." />
        <div className="p-5"><ComparacaoCategorias dados={categorias.map((c) => ({ nome: c.item, a: c.anterior, b: c.atual }))} rotuloA={dataBr(antes.concluido_em)} rotuloB={dataBr(depois.concluido_em)} /></div>
        <div className="overflow-x-auto px-2 pb-3">
          <table className="w-full text-left text-sm">
            <thead className="text-texto-3"><tr><th className="px-3 py-2 font-medium">Categoria</th><th className="px-3 py-2 font-medium">{dataBr(antes.concluido_em)}</th><th className="px-3 py-2 font-medium">{dataBr(depois.concluido_em)}</th><th className="px-3 py-2 font-medium">Variação</th></tr></thead>
            <tbody className="divide-y divide-borda">
              {linhas.map((l) => <tr key={l.codigo} className={l.codigo === "geral" ? "font-semibold" : ""}><td className="px-3 py-2.5">{l.item}</td><td className="px-3 py-2.5">{l.anterior ?? "-"}</td><td className="px-3 py-2.5">{l.atual ?? "-"}</td><td className="px-3 py-2.5"><Variacao v={l.variacao} /></td></tr>)}
            </tbody>
          </table>
        </div>
      </Cartao>
    </>
  );
}
