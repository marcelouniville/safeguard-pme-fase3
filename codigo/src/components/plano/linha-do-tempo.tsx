"use client";
import { useState } from "react";
import { Check, Clock3, Loader2, MessageSquareText, User } from "lucide-react";
import { Aviso, Barra, Cartao, Selo } from "@/components/ui";
import { PERIODO, PRIORIDADE, STATUS_PLANO } from "@/lib/rotulos";
import { api, cn, faixaReais } from "@/lib/utils";

export interface ItemPlano {
  id: number; codigo: string; titulo: string; periodo: "imediato" | "curto" | "medio" | "longo"; status: string;
  observacao: string | null; prioridade: "critica" | "alta" | "media" | "baixa"; prazoDias: number; especialista: boolean;
  custoInicial: { min: number; max: number }; gratuito: boolean; dependencias: string[];
}
const ORDEM_STATUS = ["pendente", "planejada", "em_andamento", "implementada", "validada"];

export function LinhaDoTempo({ itens: iniciais }: { itens: ItemPlano[] }) {
  const [itens, setItens] = useState(iniciais);
  const [salvando, setSalvando] = useState<number | null>(null);
  const [erro, setErro] = useState<string>();
  const concluidos = itens.filter((i) => i.status === "implementada" || i.status === "validada").length;

  async function atualizar(id: number, dados: { status?: string; observacao?: string }) {
    const antes = itens;
    setItens((l) => l.map((i) => (i.id === id ? { ...i, ...dados } : i)));
    setSalvando(id);
    const r = await api(`/api/plano/${id}`, "PATCH", dados);
    setSalvando(null);
    if (!r.ok) { setItens(antes); setErro(r.erro); } else setErro(undefined);
  }

  return (
    <div className="space-y-6">
      <Cartao className="space-y-4 p-5">
        <div>
          <p className="text-sm text-texto-2">Progresso do plano</p>
          <p className="mt-1 text-2xl font-semibold">{concluidos} de {itens.length} <span className="text-base font-normal text-texto-3">melhorias implementadas</span></p>
          <Barra valor={itens.length ? (100 * concluidos) / itens.length : 0} cor="var(--sucesso)" className="mt-3" rotulo="Progresso do plano" />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {ORDEM_STATUS.map((s) => <Selo key={s} tom={STATUS_PLANO[s].tom}>{STATUS_PLANO[s].rotulo}: {itens.filter((i) => i.status === s).length}</Selo>)}
        </div>
      </Cartao>
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
      <ol className="relative space-y-8 border-l border-borda pl-6 sm:ml-3">
        {(["imediato", "curto", "medio", "longo"] as const).map((p) => {
          const doPeriodo = itens.filter((i) => i.periodo === p);
          return (
            <li key={p}>
              <span className="absolute -left-[7px] mt-1.5 size-3.5 rounded-full border-2 border-primaria bg-fundo" aria-hidden />
              <h2 className="text-lg font-semibold">{PERIODO[p].rotulo} <span className="text-sm font-normal text-texto-3">· {PERIODO[p].prazo}</span></h2>
              {doPeriodo.length === 0 ? <p className="mt-2 text-sm text-texto-3">Nenhuma melhoria prevista neste período.</p> : (
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  {doPeriodo.map((i) => (
                    <Cartao key={i.id} className={cn("p-4", (i.status === "implementada" || i.status === "validada") && "opacity-80")}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium">{i.titulo}</p>
                        <Selo tom={PRIORIDADE[i.prioridade].tom}>{PRIORIDADE[i.prioridade].rotulo}</Selo>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto-3">
                        <span className="flex items-center gap-1"><Clock3 className="size-3" />{i.prazoDias} dias</span>
                        <span>{i.gratuito ? "Sem custo" : faixaReais(i.custoInicial)}</span>
                        {i.especialista && <span className="flex items-center gap-1"><User className="size-3" />apoio de especialista</span>}
                        {i.dependencias.length > 0 && <span>depende de: {i.dependencias.join(", ")}</span>}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <label className="sr-only" htmlFor={`st-${i.id}`}>Status de {i.titulo}</label>
                        <select id={`st-${i.id}`} value={i.status} onChange={(e) => atualizar(i.id, { status: e.target.value })}
                          className="h-9 rounded-lg border border-borda bg-cartao-2 px-2 text-sm text-texto focus:border-primaria focus:outline-none">
                          {ORDEM_STATUS.map((s) => <option key={s} value={s}>{STATUS_PLANO[s].rotulo}</option>)}
                        </select>
                        {salvando === i.id ? <Loader2 className="size-4 animate-spin text-texto-3" /> : i.status === "validada" ? <Check className="size-4 text-sucesso" /> : null}
                      </div>
                      <details className="mt-3 text-sm">
                        <summary className="flex cursor-pointer items-center gap-1.5 text-xs text-texto-2"><MessageSquareText className="size-3.5" />{i.observacao ? "Observação" : "Adicionar observação"}</summary>
                        <textarea defaultValue={i.observacao ?? ""} maxLength={500} rows={2} aria-label={`Observação de ${i.titulo}`}
                          onBlur={(e) => { if (e.target.value !== (i.observacao ?? "")) void atualizar(i.id, { observacao: e.target.value }); }}
                          className="mt-2 w-full rounded-lg border border-borda bg-cartao-2 p-2 text-sm focus:border-primaria focus:outline-none" placeholder="Ex.: orçamento pedido ao fornecedor, responsável, data combinada" />
                      </details>
                    </Cartao>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
