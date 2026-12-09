"use client";
import { useMemo, useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import { AlertTriangle, ArrowRight, Check, Clock3, Save, Sparkles, TrendingUp } from "lucide-react";
import type { Catalogo, Respostas } from "@/lib/catalogo/tipos";
import { diagnosticar, planoPersonalizado, type Cenario } from "@/lib/motor";
import { Aviso, Botao, Cartao, Selo, TituloCartao, classeEntrada } from "@/components/ui";
import { PERIODO, PRIORIDADE } from "@/lib/rotulos";
import { api, cn, faixaReais, reais } from "@/lib/utils";

const PASSOS_ORCAMENTO = [0, 500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 80000];

function Cenarios({ cenarios, ativo, onEscolher }: { cenarios: Cenario[]; ativo: string; onEscolher: (c: Cenario) => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {cenarios.map((c, i) => (
        <Cartao key={c.tipo} className={cn("flex flex-col p-5 transition", ativo === c.tipo && "border-primaria shadow-[0_0_0_3px_var(--primaria-suave)]")}>
          <div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wide text-texto-3">Cenário 0{i + 1}</p>
            {c.excedeOrcamento && <Selo tom="alerta">Acima do orçamento</Selo>}</div>
          <h3 className="mt-1 text-lg font-semibold">{c.titulo}</h3>
          <p className="mt-1 text-sm text-texto-2">{c.descricao}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-texto-3">Investimento inicial</dt><dd className="font-semibold">{reais(c.totalInicial.estimado)}</dd><dd className="text-xs text-texto-3">{faixaReais(c.totalInicial)}</dd></div>
            <div><dt className="text-texto-3">Custo mensal</dt><dd className="font-semibold">{c.totalMensal.estimado ? reais(c.totalMensal.estimado) : "Sem custo"}</dd>
              {c.excedeMensal && <dd className="text-xs text-alerta">acima do limite mensal</dd>}</div>
            <div><dt className="text-texto-3">Saldo do orçamento</dt><dd className={cn("font-semibold", c.saldo !== null && c.saldo < 0 && "text-alerta")}>{c.saldo === null ? "Sem orçamento definido" : reais(c.saldo)}</dd></div>
            <div><dt className="text-texto-3">Pontuação</dt><dd className="font-semibold">{c.pontuacaoAtual} <ArrowRight className="inline size-3" /> <span className="text-sucesso">{c.pontuacaoProjetada}</span></dd><dd className="text-xs text-texto-3">projetada</dd></div>
          </dl>
          <p className="mt-4 text-sm font-medium">{c.itens.length} {c.itens.length === 1 ? "melhoria incluída" : "melhorias incluídas"}</p>
          <ul className="mt-2 space-y-1 text-sm text-texto-2">
            {c.itens.slice(0, 6).map((a) => <li key={a.rec.codigo} className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-sucesso" />{a.rec.titulo}</li>)}
            {c.itens.length > 6 && <li className="text-texto-3">e mais {c.itens.length - 6}</li>}
          </ul>
          {c.riscosRemanescentes.length > 0 && (
            <p className="mt-3 flex gap-2 text-xs text-alerta"><AlertTriangle className="size-3.5 shrink-0" />{c.riscosRemanescentes.length} risco(s) alto(s) ou crítico(s) continuam sem tratamento.</p>
          )}
          <div className="mt-auto pt-5"><Botao variante={ativo === c.tipo ? "primaria" : "secundaria"} className="w-full" onClick={() => onEscolher(c)}>Usar como base</Botao></div>
        </Cartao>
      ))}
    </div>
  );
}

export function Simulador({ idDiagnostico, catalogo, respostas, selecaoInicial }: {
  idDiagnostico: number; catalogo: Catalogo; respostas: Respostas; selecaoInicial: string[];
}) {
  const base = useMemo(() => diagnosticar(catalogo, respostas), [catalogo, respostas]);
  const [inicial, setInicial] = useState<number | null>(base.orcamento.inicial);
  const [mensal, setMensal] = useState<number | null>(base.orcamento.mensal);
  const [selecao, setSelecao] = useState<Set<string>>(new Set(selecaoInicial));
  const [base_, setBase] = useState("custo_beneficio");
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<{ tom: "sucesso" | "perigo"; texto: string }>();

  const d = useMemo(() => diagnosticar(catalogo, respostas, { inicial, mensal }), [catalogo, respostas, inicial, mensal]);
  const orc = { ...d.orcamento, inicial, mensal };
  const plano = useMemo(
    () => planoPersonalizado(catalogo, respostas, d.recomendacoes, d.resultado.fragilidades, [...selecao], orc, d.resultado.pontuacao),
    [catalogo, respostas, d, selecao], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const incluidas = new Set(plano.itens.map((a) => a.rec.codigo));

  function alternar(codigo: string) {
    setSelecao((s) => { const n = new Set(s); if (n.has(codigo)) n.delete(codigo); else n.add(codigo); return n; });
    setMsg(undefined);
  }
  async function salvar() {
    setSalvando(true);
    const r = await api("/api/plano/selecao", "PUT", { idDiagnostico, codigos: [...incluidas] });
    setSalvando(false);
    setMsg(r.ok ? { tom: "sucesso", texto: "Seleção salva no plano de ação." } : { tom: "perigo", texto: r.erro ?? "Erro ao salvar." });
  }
  const indice = (v: number | null) => (v === null ? 0 : PASSOS_ORCAMENTO.reduce((m, p, i) => (Math.abs(p - v) < Math.abs(PASSOS_ORCAMENTO[m] - v) ? i : m), 0));

  return (
    <div className="space-y-6">
      <Cartao className="p-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><label className="font-medium" htmlFor="orc-inicial">Orçamento inicial disponível</label>
              <span className="text-lg font-semibold">{inicial === null ? "Não definido" : reais(inicial)}</span></div>
            <Slider.Root className="relative mt-4 flex h-5 touch-none items-center" min={0} max={PASSOS_ORCAMENTO.length - 1} step={1}
              value={[indice(inicial)]} onValueChange={([i]) => setInicial(PASSOS_ORCAMENTO[i])} aria-label="Orçamento inicial">
              <Slider.Track className="relative h-1.5 grow rounded-full bg-fundo-2"><Slider.Range className="absolute h-full rounded-full bg-primaria" /></Slider.Track>
              <Slider.Thumb className="block size-5 rounded-full border-2 border-primaria bg-cartao shadow focus:outline-none focus-visible:ring-4 focus-visible:ring-primaria-suave" />
            </Slider.Root>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-sm text-texto-3">Valor personalizado:</span>
              <input id="orc-inicial" inputMode="numeric" className={cn(classeEntrada, "h-9 w-36")} placeholder="R$"
                value={inicial ?? ""} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); setInicial(e.target.value.trim() ? Math.min(n, 10_000_000) : null); }} />
            </div>
          </div>
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><label className="font-medium" htmlFor="orc-mensal">Limite mensal para serviços</label>
              <span className="text-lg font-semibold">{mensal === null ? "Sem limite informado" : `${reais(mensal)}/mês`}</span></div>
            <Slider.Root className="relative mt-4 flex h-5 touch-none items-center" min={0} max={5000} step={50} value={[mensal ?? 0]}
              onValueChange={([v]) => setMensal(v)} aria-label="Limite mensal">
              <Slider.Track className="relative h-1.5 grow rounded-full bg-fundo-2"><Slider.Range className="absolute h-full rounded-full bg-primaria" /></Slider.Track>
              <Slider.Thumb className="block size-5 rounded-full border-2 border-primaria bg-cartao shadow focus:outline-none focus-visible:ring-4 focus-visible:ring-primaria-suave" />
            </Slider.Root>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-sm text-texto-3">Valor personalizado:</span>
              <input id="orc-mensal" inputMode="numeric" className={cn(classeEntrada, "h-9 w-36")} placeholder="R$/mês"
                value={mensal ?? ""} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); setMensal(e.target.value.trim() ? Math.min(n, 1_000_000) : null); }} />
            </div>
          </div>
        </div>
        <p className="mt-5 text-xs text-texto-3">Orçamento informado no diagnóstico: {base.orcamento.rotulo} · {base.orcamento.rotuloMensal}. Os valores são estimativas em faixas, sem fornecedor específico.</p>
      </Cartao>

      <Cenarios cenarios={d.cenarios} ativo={base_} onEscolher={(c) => { setBase(c.tipo); setSelecao(new Set(c.itens.map((a) => a.rec.codigo))); setMsg(undefined); }} />

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Cartao>
          <TituloCartao icone={Sparkles} titulo="Monte seu plano" descricao="Marque ou desmarque melhorias. Dependências entram automaticamente." />
          <ul className="divide-y divide-borda p-2">
            {d.recomendacoes.map((a) => {
              const marcada = incluidas.has(a.rec.codigo);
              const automatica = marcada && !selecao.has(a.rec.codigo);
              return (
                <li key={a.rec.codigo}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl px-3 py-3 hover:bg-cartao-2">
                    <input type="checkbox" checked={marcada} onChange={() => alternar(a.rec.codigo)} disabled={automatica}
                      className="mt-1 size-4 accent-[var(--primaria)]" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 text-sm font-medium">{a.rec.titulo}<Selo tom={PRIORIDADE[a.prioridade].tom}>{PRIORIDADE[a.prioridade].rotulo}</Selo>
                        {automatica && <span className="text-xs text-texto-3">(incluída como dependência)</span>}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-4 text-xs text-texto-3">
                        <span>{a.custo.gratuito ? "Sem custo" : `Inicial ${faixaReais(a.custo.inicial)}`}</span>
                        {a.custo.mensal.max > 0 && <span>Mensal {faixaReais(a.custo.mensal)}</span>}
                        <span className="flex items-center gap-1"><Clock3 className="size-3" />{PERIODO[a.periodo].rotulo}</span>
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Cartao>
        <div className="space-y-4">
          <Cartao className="sticky top-20 p-5">
            <p className="text-sm text-texto-2">Seu plano personalizado</p>
            <div className="mt-3 flex items-end gap-3">
              <div><p className="text-xs text-texto-3">Atual</p><p className="text-3xl font-semibold">{plano.pontuacaoAtual}</p></div>
              <TrendingUp className="mb-2 size-5 text-sucesso" />
              <div><p className="text-xs text-texto-3">Projetada</p><p className="text-3xl font-semibold text-sucesso">{plano.pontuacaoProjetada}</p></div>
            </div>
            <p className="mt-1 text-xs text-texto-3">A pontuação projetada supõe as melhorias implementadas corretamente. A atual não muda até um novo diagnóstico.</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-texto-2">Investimento inicial</dt><dd className="font-medium">{reais(plano.totalInicial.estimado)}</dd></div>
              <div className="flex justify-between"><dt className="text-texto-2">Faixa estimada</dt><dd>{faixaReais(plano.totalInicial)}</dd></div>
              <div className="flex justify-between"><dt className="text-texto-2">Custo mensal</dt><dd className="font-medium">{reais(plano.totalMensal.estimado)}</dd></div>
              <div className="flex justify-between"><dt className="text-texto-2">Saldo do orçamento</dt><dd className={cn("font-medium", plano.saldo !== null && plano.saldo < 0 && "text-alerta")}>{plano.saldo === null ? "-" : reais(plano.saldo)}</dd></div>
            </dl>
            {plano.excedeOrcamento && <div className="mt-3"><Aviso tom="alerta">O plano passa do orçamento inicial informado.</Aviso></div>}
            {plano.riscosRemanescentes.length > 0 && (
              <div className="mt-3"><Aviso tom="perigo" titulo={`${plano.riscosRemanescentes.length} risco(s) relevante(s) sem tratamento`}>
                <ul className="mt-1 list-disc pl-4 text-xs">{plano.riscosRemanescentes.slice(0, 5).map((f) => <li key={f.pergunta}>{f.texto}</li>)}</ul>
              </Aviso></div>
            )}
            {plano.futuras.length > 0 && <p className="mt-3 text-xs text-texto-3">{plano.futuras.length} melhoria(s) ficam para uma etapa futura.</p>}
            {msg && <div className="mt-3"><Aviso tom={msg.tom}>{msg.texto}</Aviso></div>}
            <Botao className="mt-4 w-full" onClick={salvar} carregando={salvando}><Save className="size-4" />Salvar no plano de ação</Botao>
          </Cartao>
        </div>
      </div>
    </div>
  );
}
