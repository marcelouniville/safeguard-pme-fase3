"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import * as Popover from "@radix-ui/react-popover";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CircleHelp, Clock, CloudOff, Loader2 } from "lucide-react";
import { ETAPAS, type Pergunta, type Respostas, type ValorResposta } from "@/lib/catalogo/tipos";
import { perguntasVisiveis, respostaPreenchida, respostasEfetivas } from "@/lib/motor/condicoes";
import type { Catalogo } from "@/lib/catalogo/tipos";
import { IconeNome } from "@/components/icones";
import { Aviso, Barra, Botao, classeEntrada } from "@/components/ui";
import { api, cn } from "@/lib/utils";

type Estado = "salvo" | "salvando" | "pendente" | "erro";
const SEGUNDOS_POR_PERGUNTA = 12;

export function Questionario({ id, catalogo, inicial, etapaInicial, empresa }: {
  id: number; catalogo: Catalogo; inicial: Respostas; etapaInicial: number; empresa: string;
}) {
  const router = useRouter();
  const [respostas, setRespostas] = useState<Respostas>(inicial);
  const [etapa, setEtapa] = useState(Math.min(10, Math.max(1, etapaInicial)));
  const [maxEtapa, setMaxEtapa] = useState(Math.min(10, Math.max(1, etapaInicial)));
  const [estado, setEstado] = useState<Estado>("salvo");
  const [salvoEm, setSalvoEm] = useState<Date | null>(null);
  const [destacar, setDestacar] = useState<Set<string>>(new Set());
  const [erro, setErro] = useState<string>();
  const [concluindo, setConcluindo] = useState(false);
  const sujas = useRef<Record<string, ValorResposta | null>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topo = useRef<HTMLDivElement>(null);

  const visiveis = useMemo(() => perguntasVisiveis(catalogo, respostas), [catalogo, respostas]);
  const daEtapa = visiveis.filter((p) => p.etapa === etapa);
  const restantes = visiveis.filter((p) => p.etapa >= etapa && !respostaPreenchida(p, respostas[p.codigo])).length;
  const minutos = Math.max(1, Math.round((restantes * SEGUNDOS_POR_PERGUNTA) / 60));
  const infoEtapa = ETAPAS[etapa - 1];

  const salvar = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    const lote = sujas.current;
    if (Object.keys(lote).length === 0) return true;
    sujas.current = {};
    setEstado("salvando");
    const r = await api(`/api/diagnosticos/${id}/respostas`, "PUT", { etapa, respostas: lote });
    if (!r.ok) {
      sujas.current = { ...lote, ...sujas.current };
      setEstado("erro");
      setErro(r.erro);
      return false;
    }
    setErro(undefined);
    setEstado(Object.keys(sujas.current).length ? "pendente" : "salvo");
    setSalvoEm(new Date());
    return true;
  }, [etapa, id]);

  // Salvamento automático: 800 ms depois da última alteração.
  const responder = (p: Pergunta, valor: ValorResposta | null) => {
    setRespostas((atual) => {
      const novo = { ...atual };
      if (valor === null) delete novo[p.codigo];
      else novo[p.codigo] = valor;
      // Respostas de perguntas que sumiram com esta escolha também são limpas no servidor.
      const efetivas = respostasEfetivas(catalogo, novo);
      for (const c of Object.keys(novo)) if (!(c in efetivas)) { sujas.current[c] = null; }
      return efetivas;
    });
    sujas.current[p.codigo] = valor;
    setDestacar((d) => { const n = new Set(d); n.delete(p.codigo); return n; });
    setEstado("pendente");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void salvar(), 800);
  };

  useEffect(() => {
    const aviso = (e: BeforeUnloadEvent) => { if (Object.keys(sujas.current).length) e.preventDefault(); };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, []);

  async function irPara(n: number) {
    await salvar();
    setEtapa(n);
    setMaxEtapa((m) => Math.max(m, n));
    setDestacar(new Set());
    topo.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function avancar() {
    const faltando = daEtapa.filter((p) => p.obrigatoria && !respostaPreenchida(p, respostas[p.codigo]));
    if (faltando.length) {
      setDestacar(new Set(faltando.map((p) => p.codigo)));
      document.getElementById(`p-${faltando[0].codigo}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (etapa < 10) return irPara(etapa + 1);
    setConcluindo(true);
    if (!(await salvar())) return setConcluindo(false);
    // Grava a etapa 10 como alcançada antes de concluir.
    await api(`/api/diagnosticos/${id}/respostas`, "PUT", { etapa: 10, respostas: {} });
    const r = await api(`/api/diagnosticos/${id}/concluir`, "POST");
    if (!r.ok) {
      setConcluindo(false);
      return setErro(r.erro);
    }
    router.refresh();
  }

  return (
    <div ref={topo} className="scroll-mt-24">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-texto-2">Diagnóstico · {empresa}</p>
          <h1 className="text-2xl font-semibold tracking-tight">Etapa {etapa} de 10</h1>
        </div>
        <div className="flex items-center gap-4 text-sm text-texto-2">
          <span className="flex items-center gap-1.5"><Clock className="size-4" />cerca de {minutos} min restantes</span>
          <span className="flex items-center gap-1.5" aria-live="polite">
            {estado === "salvando" && <><Loader2 className="size-4 animate-spin" />Salvando...</>}
            {estado === "pendente" && <><Loader2 className="size-4 opacity-40" />Alterações não salvas</>}
            {estado === "salvo" && <><CheckCircle2 className="size-4 text-sucesso" />{salvoEm ? `Salvo às ${salvoEm.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "Progresso salvo"}</>}
            {estado === "erro" && <><CloudOff className="size-4 text-perigo" />Não salvo</>}
          </span>
        </div>
      </div>
      <Barra valor={((etapa - 1) / 10) * 100 + (daEtapa.length ? (daEtapa.filter((p) => respostaPreenchida(p, respostas[p.codigo])).length / daEtapa.length) * 10 : 10)} rotulo="Progresso do diagnóstico" />

      <div className="mt-8 grid gap-8 lg:grid-cols-[230px_1fr]">
        <ol className="hidden space-y-1 lg:block" aria-label="Etapas">
          {ETAPAS.map((e) => {
            const liberada = e.numero <= maxEtapa;
            return (
              <li key={e.numero}>
                <button disabled={!liberada} onClick={() => irPara(e.numero)} aria-current={e.numero === etapa ? "step" : undefined}
                  className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition",
                    e.numero === etapa ? "bg-primaria-suave font-medium text-primaria" : liberada ? "text-texto-2 hover:bg-cartao-2" : "text-texto-3 opacity-60")}>
                  <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-[11px]",
                    e.numero < maxEtapa || (e.numero === maxEtapa && e.numero !== etapa) ? "border-sucesso bg-sucesso-suave text-sucesso" : "border-borda-forte")}>
                    {e.numero < maxEtapa ? <Check className="size-3" /> : e.numero}
                  </span>
                  <IconeNome nome={e.icone} className="size-4 shrink-0 opacity-70" /><span className="truncate">{e.titulo}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <div>
          <AnimatePresence mode="wait">
            <motion.div key={etapa} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}>
              <div className="mb-6 flex items-start gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primaria-suave text-primaria"><IconeNome nome={infoEtapa.icone} className="size-6" /></span>
                <div><h2 className="text-xl font-semibold">{infoEtapa.titulo}</h2><p className="text-sm text-texto-2">{infoEtapa.descricao}</p></div>
              </div>
              <div className="space-y-4">
                {daEtapa.map((p) => (
                  <CartaoPergunta key={p.codigo} p={p} valor={respostas[p.codigo]} destacada={destacar.has(p.codigo)} onChange={(v) => responder(p, v)} />
                ))}
              </div>
            </motion.div>
          </AnimatePresence>

          {erro && <div className="mt-5"><Aviso tom="perigo" titulo="Não foi possível salvar">{erro} <button className="underline" onClick={() => void salvar()}>Tentar de novo</button></Aviso></div>}
          {destacar.size > 0 && <div className="mt-5"><Aviso tom="alerta">Responda as perguntas destacadas para continuar. Se não souber, escolha &quot;Não sei informar&quot;.</Aviso></div>}

          <div className="mt-8 flex items-center justify-between border-t border-borda pt-6">
            <Botao variante="fantasma" onClick={() => irPara(etapa - 1)} disabled={etapa === 1}><ArrowLeft className="size-4" />Voltar</Botao>
            <Botao onClick={avancar} carregando={concluindo}>
              {etapa < 10 ? <>Avançar<ArrowRight className="size-4" /></> : "Concluir e ver resultado"}
            </Botao>
          </div>
          <p className="mt-4 text-center text-xs text-texto-3">O progresso é salvo automaticamente. Você pode sair e continuar depois pela Visão geral.</p>
        </div>
      </div>
    </div>
  );
}

function CartaoPergunta({ p, valor, destacada, onChange }: { p: Pergunta; valor: ValorResposta | undefined; destacada: boolean; onChange: (v: ValorResposta | null) => void }) {
  const escolhidas = Array.isArray(valor) ? valor : [];
  return (
    <fieldset id={`p-${p.codigo}`} className={cn("scroll-mt-24 rounded-2xl border bg-cartao p-5 transition", destacada ? "border-alerta shadow-[0_0_0_3px_var(--alerta-suave)]" : "border-borda")}>
      <legend className="sr-only">{p.texto}</legend>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-cartao-2 text-texto-2"><IconeNome nome={p.icone} className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{p.texto}{!p.obrigatoria && <span className="ml-2 text-xs font-normal text-texto-3">(opcional)</span>}</p>
          <p className="mt-1 text-sm text-texto-2">{p.explicacao}</p>
          {p.termo && (
            <Popover.Root>
              <Popover.Trigger className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primaria hover:underline">
                <CircleHelp className="size-3.5" />O que significa {p.termo.nome}?
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content sideOffset={6} className="z-50 max-w-sm rounded-xl border border-borda bg-cartao p-4 text-sm text-texto-2 shadow-cartao">
                  <p className="mb-1 font-semibold text-texto">{p.termo.nome}</p>{p.termo.ajuda}
                  <Popover.Arrow className="fill-[var(--cartao)]" />
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
        </div>
      </div>

      <div className="mt-4">
        {(p.tipo === "unica" || p.tipo === "multipla") && (
          <div className="grid gap-2 sm:grid-cols-2" role={p.tipo === "unica" ? "radiogroup" : "group"} aria-label={p.texto}>
            {p.opcoes.map((o) => {
              const marcada = escolhidas.includes(o.codigo);
              const alternar = () => {
                if (p.tipo === "unica") return onChange([o.codigo]);
                let nova = marcada ? escolhidas.filter((c) => c !== o.codigo) : [...escolhidas, o.codigo];
                if (!marcada && o.exclusiva) nova = [o.codigo];
                else if (!marcada) nova = nova.filter((c) => !p.opcoes.find((x) => x.codigo === c)?.exclusiva);
                onChange(nova.length ? nova : null);
              };
              const neutra = o.natureza === "nao_sei" || o.natureza === "nao_aplica" || o.exclusiva;
              return (
                <button key={o.codigo} type="button" onClick={alternar} role={p.tipo === "unica" ? "radio" : "checkbox"} aria-checked={marcada}
                  className={cn("flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition",
                    marcada ? "border-primaria bg-primaria-suave text-texto" : "border-borda hover:border-borda-forte hover:bg-cartao-2",
                    neutra && !marcada && "border-dashed text-texto-2")}>
                  <span className={cn("grid size-4.5 shrink-0 place-items-center border transition", p.tipo === "unica" ? "rounded-full" : "rounded-md",
                    marcada ? "border-primaria bg-primaria text-white" : "border-borda-forte")}>
                    {marcada && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  {o.rotulo}
                </button>
              );
            })}
          </div>
        )}
        {p.tipo === "texto" && (
          <input className={classeEntrada} maxLength={150} defaultValue={typeof valor === "string" ? valor : ""} aria-label={p.texto}
            onChange={(e) => onChange(e.target.value.trim() ? e.target.value : null)} />
        )}
        {(p.tipo === "moeda" || p.tipo === "numero") && (
          <div className="relative max-w-xs">
            {p.tipo === "moeda" && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-texto-3">R$</span>}
            <input className={cn(classeEntrada, p.tipo === "moeda" && "pl-10")} inputMode="numeric" aria-label={p.texto}
              defaultValue={typeof valor === "number" ? (p.tipo === "moeda" ? Math.round(valor / 100) : valor) : ""}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, ""));
                onChange(e.target.value.trim() && Number.isFinite(n) ? (p.tipo === "moeda" ? n * 100 : n) : null);
              }} />
          </div>
        )}
      </div>
    </fieldset>
  );
}
