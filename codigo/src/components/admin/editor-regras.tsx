"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Botao, Cartao, Aviso, TituloCartao, classeEntrada } from "@/components/ui";
import { PRIORIDADE } from "@/lib/rotulos";
import { api, cn } from "@/lib/utils";

type Cat = { codigo: string; nome: string; peso: number };
type Perg = { codigo: string; texto: string; categoria: string | null; peso: number };
type Rec = { codigo: string; titulo: string; prioridadeBase: "critica" | "alta" | "media" | "baixa"; inicialMin: number; inicialMax: number; gratuito: boolean };

export function NovoRascunho() {
  const router = useRouter();
  const [c, setC] = useState(false); const [erro, setErro] = useState<string>();
  return (
    <div className="flex items-center gap-3">
      {erro && <span className="text-xs text-perigo">{erro}</span>}
      <Botao carregando={c} onClick={async () => { setC(true); const r = await api("/api/admin/regras", "POST"); setC(false); if (r.ok) router.refresh(); else setErro(r.erro); }}>Criar rascunho a partir da vigente</Botao>
    </div>
  );
}

export function EditorRegras({ id, numero, descricao, categorias, perguntas, recomendacoes }: { id: number; numero: number; descricao: string; categorias: Cat[]; perguntas: Perg[]; recomendacoes: Rec[] }) {
  const router = useRouter();
  const [desc, setDesc] = useState(descricao);
  const [cats, setCats] = useState(categorias);
  const [pergs, setPergs] = useState(perguntas);
  const [recs, setRecs] = useState(recomendacoes);
  const [msg, setMsg] = useState<{ tom: "sucesso" | "perigo"; texto: string }>();
  const [acao, setAcao] = useState<string>();
  const [filtro, setFiltro] = useState("");
  const nomeCat = useMemo(() => Object.fromEntries(categorias.map((c) => [c.codigo, c.nome])), [categorias]);
  const somaPesos = cats.reduce((s, c) => s + c.peso, 0);

  const mudou = <T extends { codigo: string }>(atual: T[], orig: T[]) => atual.filter((a, i) => JSON.stringify(a) !== JSON.stringify(orig[i]));
  async function salvar() {
    setAcao("salvar"); setMsg(undefined);
    const r = await api(`/api/admin/regras/${id}`, "PATCH", {
      descricao: desc !== descricao ? desc : undefined,
      categorias: mudou(cats, categorias).map(({ codigo, peso }) => ({ codigo, peso })),
      perguntas: mudou(pergs, perguntas).map(({ codigo, peso }) => ({ codigo, peso })),
      recomendacoes: mudou(recs, recomendacoes).map(({ codigo, prioridadeBase, inicialMin, inicialMax }) => ({ codigo, prioridadeBase, inicialMin, inicialMax })),
    });
    setAcao(undefined);
    setMsg(r.ok ? { tom: "sucesso", texto: "Ajustes salvos no rascunho. Os diagnósticos só passam a usá-los depois de publicar." } : { tom: "perigo", texto: r.erro ?? "Falha ao salvar." });
    if (r.ok) router.refresh();
  }
  async function publicar() {
    if (!confirm(`Publicar a versão ${numero}? Novos diagnósticos passam a usar estas regras; os já concluídos continuam com a versão em que foram feitos.`)) return;
    setAcao("publicar");
    const r = await api(`/api/admin/regras/${id}/publicar`, "POST");
    setAcao(undefined);
    if (r.ok) router.refresh(); else setMsg({ tom: "perigo", texto: r.erro ?? "Falha ao publicar." });
  }
  async function descartar() {
    if (!confirm("Descartar o rascunho? Os ajustes não salvos e salvos serão perdidos.")) return;
    setAcao("descartar");
    const r = await api(`/api/admin/regras/${id}`, "DELETE");
    setAcao(undefined);
    if (r.ok) router.refresh(); else setMsg({ tom: "perigo", texto: r.erro ?? "Falha ao descartar." });
  }
  const num = (v: string) => (v === "" ? 0 : Number(v));
  const f = filtro.toLowerCase();

  return (
    <div className="space-y-4">
      <Cartao className="p-5">
        <TituloCartao titulo={`Rascunho da versão ${numero}`} descricao="Ajuste pesos, prioridades e faixas de custo. Salvar valida o catálogo inteiro antes de gravar." acao={
          <div className="flex flex-wrap gap-2">
            <Botao variante="fantasma" carregando={acao === "descartar"} onClick={descartar}>Descartar</Botao>
            <Botao variante="secundaria" carregando={acao === "salvar"} onClick={salvar}>Salvar ajustes</Botao>
            <Botao carregando={acao === "publicar"} onClick={publicar}>Publicar versão</Botao>
          </div>} />
        <label htmlFor="desc-versao" className="mt-4 block text-sm font-medium">Descrição da versão</label>
        <input id="desc-versao" className={cn(classeEntrada, "mt-1.5")} value={desc} maxLength={300} onChange={(e) => setDesc(e.target.value)} />
        {msg && <div className="mt-3"><Aviso tom={msg.tom} icone={msg.tom === "sucesso" ? CheckCircle2 : AlertTriangle}>{msg.texto}</Aviso></div>}
      </Cartao>

      <Cartao className="p-5">
        <TituloCartao titulo="Pesos das categorias" descricao={`Soma atual: ${somaPesos.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}. A pontuação geral é a média ponderada; os pesos são relativos entre si.`} />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cats.map((c, i) => (
            <label key={c.codigo} className="flex items-center justify-between gap-3 rounded-xl bg-fundo-2 px-3 py-2 text-sm">
              <span>{c.nome}</span>
              <input type="number" step="0.1" min={0} max={10} value={c.peso} aria-label={`Peso de ${c.nome}`} className="h-8 w-20 rounded-lg border border-borda bg-cartao px-2 text-right tabular-nums"
                onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, peso: num(e.target.value) } : x)))} />
            </label>
          ))}
        </div>
      </Cartao>

      <Cartao className="p-5">
        <TituloCartao titulo="Pesos das perguntas" descricao="Peso 0 deixa a pergunta só informativa (não pontua)." acao={
          <input placeholder="Filtrar..." value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar perguntas e recomendações" className={cn(classeEntrada, "h-9 w-56")} />} />
        <div className="mt-4 max-h-[420px] overflow-y-auto">
          <table className="w-full text-sm"><tbody>
            {pergs.map((p, i) => (!f || p.texto.toLowerCase().includes(f) || p.codigo.includes(f)) && (
              <tr key={p.codigo} className="border-t border-borda first:border-0">
                <td className="py-2 pr-3"><p>{p.texto}</p><p className="text-xs text-texto-3">{p.categoria ? nomeCat[p.categoria] : "Contexto (não pontua)"} · {p.codigo}</p></td>
                <td className="w-24 py-2 text-right">
                  <input type="number" step="0.1" min={0} max={10} value={p.peso} disabled={!p.categoria} aria-label={`Peso: ${p.texto}`} className="h-8 w-20 rounded-lg border border-borda bg-cartao px-2 text-right tabular-nums disabled:opacity-40"
                    onChange={(e) => setPergs(pergs.map((x, j) => (j === i ? { ...x, peso: num(e.target.value) } : x)))} />
                </td>
              </tr>
            ))}
          </tbody></table>
        </div>
      </Cartao>

      <Cartao className="p-5">
        <TituloCartao titulo="Recomendações: prioridade e custo inicial" descricao="Faixa de custo base em reais, antes dos acréscimos por colaborador ou computador. Sem preço de fornecedor." />
        <div className="mt-4 max-h-[460px] overflow-y-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-texto-3"><tr><th className="pb-2 font-medium">Recomendação</th><th className="pb-2 font-medium">Prioridade base</th><th className="pb-2 text-right font-medium">Mín. (R$)</th><th className="pb-2 text-right font-medium">Máx. (R$)</th></tr></thead>
            <tbody>
              {recs.map((r, i) => (!f || r.titulo.toLowerCase().includes(f) || r.codigo.includes(f)) && (
                <tr key={r.codigo} className="border-t border-borda">
                  <td className="py-2 pr-3">{r.titulo}{r.gratuito && <span className="ml-2 text-xs text-texto-3">(sem custo de compra)</span>}</td>
                  <td className="py-2">
                    <select value={r.prioridadeBase} aria-label={`Prioridade: ${r.titulo}`} className="h-8 rounded-lg border border-borda bg-cartao px-2"
                      onChange={(e) => setRecs(recs.map((x, j) => (j === i ? { ...x, prioridadeBase: e.target.value as Rec["prioridadeBase"] } : x)))}>
                      {Object.entries(PRIORIDADE).map(([k, v]) => <option key={k} value={k}>{v.rotulo}</option>)}
                    </select>
                  </td>
                  {(["inicialMin", "inicialMax"] as const).map((k) => (
                    <td key={k} className="py-2 text-right">
                      <input type="number" min={0} step={50} value={r[k]} aria-label={`${k === "inicialMin" ? "Mínimo" : "Máximo"}: ${r.titulo}`} className="h-8 w-24 rounded-lg border border-borda bg-cartao px-2 text-right tabular-nums"
                        onChange={(e) => setRecs(recs.map((x, j) => (j === i ? { ...x, [k]: Math.round(num(e.target.value)) } : x)))} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Cartao>
    </div>
  );
}
