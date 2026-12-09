"use client";
import { useEffect, useState } from "react";
import { AlertOctagon, BookOpen, CheckCircle2, CircleSlash, Code2, Info, Loader2, ShieldAlert, XCircle } from "lucide-react";
import { Medidor } from "@/components/graficos";
import { Aviso, Barra, Cartao, Selo, TituloCartao } from "@/components/ui";
import { NIVEL_RISCO, RESULTADO_SITE } from "@/lib/rotulos";
import { SIGNIFICADOS } from "@/lib/significados";
import { api, cn, dataHoraBr } from "@/lib/utils";

interface Verificacao {
  grupo: string; codigo: string; titulo: string; resultado: string; confirmado: boolean; peso: number;
  explicacao: string; impacto: string | null; recomendacao: string | null; responsavel: string | null; evidencia: Record<string, unknown>;
}
interface Analise {
  id_analise: number; url: string; host: string; status: "fila" | "executando" | "concluida" | "falhou"; progresso: number; etapa: string | null;
  criada_em: string; concluida_em: string | null; pontuacao: number | null; nivel_risco: string | null; erro: string | null;
  resumo: { pontuacao: number; verificavelPct: number; contagem: Record<string, number>; urlFinal?: string; saltos?: string[]; truncado?: boolean } | null;
  verificacoes: Verificacao[];
}
const GRUPOS: Record<string, string> = {
  https: "HTTPS e certificado", cabecalhos: "Cabeçalhos de segurança", cookies: "Cookies", exposicao: "Exposição de arquivos e informações",
  conteudo: "Conteúdo misto e CORS", dominio: "Domínio e e-mail (DNS)", reputacao: "Reputação",
};
const ORDEM = ["critico", "alto", "moderado", "baixo", "nao_verificado", "informativo", "aprovado"];
const ICONE: Record<string, typeof Info> = { critico: AlertOctagon, alto: ShieldAlert, moderado: ShieldAlert, baixo: Info, informativo: Info, aprovado: CheckCircle2, nao_verificado: CircleSlash };
const ROTULO = { ...Object.fromEntries(Object.entries(RESULTADO_SITE).map(([k, v]) => [k, v.rotulo])), nao_verificado: "Não verificado" } as Record<string, string>;

function Achado({ v }: { v: Verificacao }) {
  const [tecnico, setTecnico] = useState(false);
  const Ic = ICONE[v.resultado] ?? Info;
  const tom = RESULTADO_SITE[v.resultado]?.tom ?? "neutro";
  const sig = SIGNIFICADOS[v.codigo];
  const falhou = ["critico", "alto", "moderado", "baixo"].includes(v.resultado);
  const titulo = falhou && sig ? sig.problema : v.titulo;
  return (
    <details className="group rounded-xl border border-borda bg-cartao [&_summary::-webkit-details-marker]:hidden" open={v.resultado === "critico"}>
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
        <Ic className="size-4 shrink-0" style={{ color: `var(--${tom === "neutro" ? "texto-3" : tom})` }} />
        <span className="min-w-0 flex-1 text-sm font-medium">{titulo}</span>
        {v.resultado !== "aprovado" && v.resultado !== "nao_verificado" && v.resultado !== "informativo" && (
          <span className="hidden text-xs text-texto-3 sm:inline">{v.confirmado ? "Problema confirmado" : "Proteção ausente"}</span>
        )}
        <Selo tom={tom}>{ROTULO[v.resultado]}</Selo>
      </summary>
      <div className="border-t border-borda p-4 text-sm">
        <div role="tablist" className="mb-4 inline-flex rounded-lg bg-fundo-2 p-1 text-xs">
          <button role="tab" aria-selected={!tecnico} onClick={() => setTecnico(false)} className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5", !tecnico ? "bg-cartao font-medium shadow" : "text-texto-2")}><BookOpen className="size-3.5" />Entender de forma simples</button>
          <button role="tab" aria-selected={tecnico} onClick={() => setTecnico(true)} className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5", tecnico ? "bg-cartao font-medium shadow" : "text-texto-2")}><Code2 className="size-3.5" />Visualizar detalhes técnicos</button>
        </div>
        {!tecnico ? (
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-texto-3">Severidade</dt><dd className="mt-0.5">{ROTULO[v.resultado]}{falhou && <span className="text-texto-3"> · {v.confirmado ? "problema confirmado" : "proteção ausente"}</span>}</dd></div>
            <div><dt className="text-texto-3">Evidência</dt><dd className="mt-0.5 text-texto-2">{v.explicacao}</dd></div>
            {sig && <div className="sm:col-span-2"><dt className="text-texto-3">O que significa</dt><dd className="mt-0.5 text-texto-2">{sig.significa}</dd></div>}
            {v.impacto && <div><dt className="text-texto-3">Possível impacto</dt><dd className="mt-0.5 text-texto-2">{v.impacto}</dd></div>}
            {v.recomendacao && <div><dt className="text-texto-3">Recomendação</dt><dd className="mt-0.5 text-texto-2">{v.recomendacao}</dd></div>}
            {v.responsavel && <div><dt className="text-texto-3">Responsável sugerido</dt><dd className="mt-0.5">{v.responsavel}</dd></div>}
          </dl>
        ) : (
          <div>
            <p className="mb-2 text-xs text-texto-3">{v.titulo} · dados coletados ({v.grupo}/{v.codigo}). Conteúdo vindo do site é exibido como texto, nunca executado.</p>
            <pre className="max-h-72 overflow-auto rounded-lg bg-fundo-2 p-3 font-mono text-xs leading-relaxed text-texto-2">{JSON.stringify(v.evidencia, null, 2)}</pre>
          </div>
        )}
      </div>
    </details>
  );
}

export function ResultadoSite({ inicial }: { inicial: Analise }) {
  const [a, setA] = useState(inicial);
  const [falhaConsulta, setFalhaConsulta] = useState(false);
  const andamento = a.status === "fila" || a.status === "executando";

  useEffect(() => {
    if (!andamento) return;
    const t = setInterval(async () => {
      const r = await api<Analise>(`/api/sites/${a.id_analise}`);
      if (r.ok) { setA(r.dados); setFalhaConsulta(false); } else setFalhaConsulta(true);
    }, 1500);
    return () => clearInterval(t);
  }, [andamento, a.id_analise]);

  if (andamento) {
    return (
      <Cartao className="mx-auto max-w-xl p-8 text-center">
        <Loader2 className="mx-auto size-8 animate-spin text-primaria" />
        <p className="mt-4 font-medium">{a.status === "fila" ? "Na fila para análise" : a.etapa ?? "Analisando"}</p>
        <p className="mt-1 text-sm text-texto-2">{a.host}</p>
        <Barra valor={a.progresso} className="mt-6" rotulo="Progresso da análise" />
        <p className="mt-2 text-xs text-texto-3">{a.progresso}%. O progresso reflete as etapas concluídas no servidor.</p>
        {falhaConsulta && <div className="mt-4"><Aviso tom="alerta">Não foi possível consultar o andamento; tentando de novo.</Aviso></div>}
      </Cartao>
    );
  }
  if (a.status === "falhou") {
    return <Aviso tom="perigo" icone={XCircle} titulo="A análise não pôde ser concluída">{a.erro ?? "Erro desconhecido."} Nenhum resultado parcial é exibido para não induzir a erro.</Aviso>;
  }

  const r = a.resumo!;
  const grupos = Object.keys(GRUPOS).map((g) => ({ g, itens: a.verificacoes.filter((v) => v.grupo === g).sort((x, y) => ORDEM.indexOf(x.resultado) - ORDEM.indexOf(y.resultado)) })).filter((x) => x.itens.length);
  const problemas = a.verificacoes.filter((v) => ["critico", "alto"].includes(v.resultado));
  const nivel = a.nivel_risco ? NIVEL_RISCO[a.nivel_risco] : null;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Cartao className="flex flex-col items-center justify-center p-6">
          <p className="mb-2 text-sm text-texto-2">Segurança do website</p>
          <Medidor valor={a.pontuacao ?? 0} faixa={nivel?.rotulo ?? ""} />
          <p className="mt-2 text-xs text-texto-3">{r.verificavelPct}% das verificações puderam ser feitas</p>
        </Cartao>
        <Cartao>
          <TituloCartao titulo="Resumo das verificações" descricao={`Concluída em ${dataHoraBr(a.concluida_em)}${r.urlFinal ? ` · página final: ${r.urlFinal}` : ""}`} />
          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
            {ORDEM.map((k) => (
              <div key={k} className="rounded-xl bg-fundo-2 p-3">
                <p className="text-2xl font-semibold">{r.contagem[k] ?? 0}</p>
                <p className="text-xs text-texto-3">{ROTULO[k]}</p>
              </div>
            ))}
          </div>
          {r.saltos && r.saltos.length > 1 && <p className="px-5 pb-4 text-xs text-texto-3">Redirecionamentos: {r.saltos.join(" → ")}</p>}
        </Cartao>
      </div>
      {problemas.length > 0 && (
        <Aviso tom="perigo" icone={AlertOctagon} titulo={`${problemas.length} ponto(s) de severidade crítica ou alta`}>
          <ul className="mt-1 list-disc pl-5">{problemas.map((p) => <li key={p.codigo}>{p.titulo}</li>)}</ul>
        </Aviso>
      )}
      <Aviso tom="primaria" icone={Info} titulo="Como ler">“Problema confirmado” é algo observado diretamente (ex.: certificado vencido). “Proteção ausente” é uma camada recomendada que não foi encontrada. “Não verificado” significa que o teste não pôde ser feito e não conta na nota.</Aviso>
      {grupos.map(({ g, itens }) => (
        <section key={g}>
          <h2 className="mb-2 mt-6 text-base font-semibold">{GRUPOS[g]}</h2>
          <div className="space-y-2">{itens.map((v) => <Achado key={v.codigo} v={v} />)}</div>
        </section>
      ))}
      <p className="pt-2 text-xs text-texto-3">Análise passiva e pontual da configuração pública. Não substitui um teste de invasão autorizado nem garante ausência de vulnerabilidades.</p>
    </div>
  );
}
