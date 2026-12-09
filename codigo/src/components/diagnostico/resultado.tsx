import Link from "next/link";
import {
  AlertOctagon, CalendarRange, CheckCircle2, CircleHelp, FileDown, Gauge, Grid3x3, Lightbulb, ShieldAlert, Sparkles, Target, Wallet,
} from "lucide-react";
import type { Retrato } from "@/server/conclusao";
import type { RecomendacaoAplicada } from "@/lib/motor/recomendacoes";
import { BarrasCategorias, Medidor, RadarCategorias } from "@/components/graficos";
import { Aviso, BotaoLink, Cartao, Metrica, Selo, TituloCartao } from "@/components/ui";
import { CONFIANCA, DIFICULDADE, NIVEL_RISCO, PERIODO, PRIORIDADE, SEVERIDADE } from "@/lib/rotulos";
import { faixaReais } from "@/lib/utils";

const SEV_ROTULO: Record<string, string> = { critica: "Crítico", alta: "Alto", media: "Moderado", baixa: "Baixo" };

export function CartaoRecomendacao({ a, recomendacoes, aberta = false }: { a: RecomendacaoAplicada; recomendacoes: RecomendacaoAplicada[]; aberta?: boolean }) {
  const r = a.rec;
  // Dependência fora da lista já é atendida pela empresa: não aparece.
  const deps = r.dependencias.flatMap((d) => recomendacoes.filter((x) => x.rec.codigo === d).map((x) => x.rec.titulo));
  return (
    <details open={aberta} className="group rounded-2xl border border-borda bg-cartao transition open:shadow-cartao [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-5">
        <Selo tom={PRIORIDADE[a.prioridade].tom}>Prioridade {PRIORIDADE[a.prioridade].rotulo.toLowerCase()}</Selo>
        <span className="min-w-0 flex-1 font-medium">{r.titulo}</span>
        <span className="text-sm text-texto-2">{a.custo.gratuito ? "Sem custo" : `${faixaReais(a.custo.inicial)}${a.custo.mensal.max ? ` + ${faixaReais(a.custo.mensal)}/mês` : ""}`}</span>
        <span className="text-xs text-texto-3 transition group-open:rotate-180">▾</span>
      </summary>
      <div className="grid gap-6 border-t border-borda p-5 text-sm lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <div><p className="font-medium text-texto">Problema identificado</p><p className="mt-1 text-texto-2">{r.problema}</p></div>
          <div><p className="font-medium text-texto">Risco associado</p><p className="mt-1 text-texto-2">{r.risco}</p></div>
          <div><p className="font-medium text-texto">Solução recomendada</p><p className="mt-1 text-texto-2">{r.solucao}</p></div>
          <div><p className="font-medium text-texto">Por que é recomendada</p><p className="mt-1 text-texto-2">{r.porque}</p></div>
          <div><p className="font-medium text-texto">Benefícios para a empresa</p>
            <ul className="mt-1 space-y-1 text-texto-2">{r.beneficios.map((b) => <li key={b} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-sucesso" />{b}</li>)}</ul></div>
          {a.motivos.length > 0 && (
            <div><p className="font-medium text-texto">Por que apareceu para você</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-texto-3">{a.motivos.map((m) => <li key={m}>{m}</li>)}</ul></div>
          )}
        </div>
        <dl className="grid h-fit grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-fundo-2 p-4">
          <div><dt className="text-texto-3">Impacto esperado</dt><dd className="mt-0.5">{r.impacto}</dd></div>
          <div><dt className="text-texto-3">Dificuldade</dt><dd className="mt-0.5">{DIFICULDADE[r.dificuldade]}</dd></div>
          <div><dt className="text-texto-3">Prazo estimado</dt><dd className="mt-0.5">{r.prazoDias} dias · {PERIODO[a.periodo].rotulo.toLowerCase()}</dd></div>
          <div><dt className="text-texto-3">Especialista</dt><dd className="mt-0.5">{r.requerEspecialista ? "Recomendado" : "Não necessário"}</dd></div>
          <div className="col-span-2"><dt className="text-texto-3">Custo inicial estimado</dt><dd className="mt-0.5">{faixaReais(a.custo.inicial)}</dd></div>
          <div className="col-span-2"><dt className="text-texto-3">Custo mensal estimado</dt><dd className="mt-0.5">{a.custo.mensal.max ? faixaReais(a.custo.mensal) : "Sem custo recorrente"}</dd></div>
          <div className="col-span-2"><dt className="text-texto-3">Premissas da estimativa</dt><dd className="mt-0.5 text-texto-2">{r.premissas}</dd></div>
          {deps.length > 0 && <div className="col-span-2"><dt className="text-texto-3">Depende de</dt><dd className="mt-0.5">{deps.join(", ")}</dd></div>}
        </dl>
      </div>
    </details>
  );
}

/** Matriz 3x3: impacto (peso efetivo no contexto) x exposição (quanto falta da prática). */
function MatrizRisco({ retrato }: { retrato: Retrato }) {
  const impacto = (w: number) => (w >= 4 ? 2 : w >= 2.5 ? 1 : 0);
  const exposicao = (v: number) => (v <= 0.2 ? 2 : v <= 0.45 ? 1 : 0);
  const celulas: string[][][] = [0, 1, 2].map(() => [[], [], []]);
  for (const f of retrato.resultado.fragilidades) celulas[impacto(f.pesoEfetivo)][exposicao(f.valor)].push(f.texto);
  const cor = (i: number, e: number) => {
    const s = i + e;
    return s >= 4 ? "var(--perigo)" : s === 3 ? "var(--laranja)" : s === 2 ? "var(--alerta)" : "var(--texto-3)";
  };
  const rot = ["Baixo", "Médio", "Alto"];
  return (
    <div className="p-5">
      <div className="grid grid-cols-[auto_repeat(3,1fr)] gap-1.5 text-xs">
        <span />
        {["Parcial", "Grande", "Total"].map((t) => <span key={t} className="pb-1 text-center text-texto-3">{t}</span>)}
        {[2, 1, 0].map((i) => (
          <div key={i} className="contents">
            <span className="flex items-center pr-2 text-texto-3">{rot[i]}</span>
            {[0, 1, 2].map((e) => {
              const itens = celulas[i][e];
              return (
                <div key={e} title={itens.join("\n")} className="grid aspect-[5/3] place-items-center rounded-lg text-base font-semibold"
                  style={{ background: itens.length ? `color-mix(in srgb, ${cor(i, e)} 22%, transparent)` : "var(--fundo-2)", color: itens.length ? "var(--texto)" : "var(--texto-3)" }}>
                  {itens.length || ""}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-between text-xs text-texto-3"><span>↑ Impacto no negócio</span><span>Exposição (quanto falta da prática) →</span></div>
    </div>
  );
}

export function ResultadoDiagnostico({ retrato, id, empresa, concluidoEm, demonstracao }: {
  retrato: Retrato; id: number; empresa: string; concluidoEm: string; demonstracao: boolean;
}) {
  const { resultado: res, recomendacoes, resumo } = retrato;
  const criticas = res.fragilidades.filter((f) => f.severidade === "critica");
  const risco = NIVEL_RISCO[res.nivelRisco];
  const porPeriodo = (["imediato", "curto", "medio", "longo"] as const).map((p) => ({ p, itens: recomendacoes.filter((a) => a.periodo === p) }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-texto-2">{empresa} · concluído em {concluidoEm} · regras v{res.versaoRegras}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Resultado do diagnóstico</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <BotaoLink href={`/api/relatorios/diagnostico/${id}?versao=executiva`} variante="secundaria" prefetch={false}><FileDown className="size-4" />PDF executivo</BotaoLink>
          <BotaoLink href={`/api/relatorios/diagnostico/${id}?versao=tecnica`} variante="secundaria" prefetch={false}><FileDown className="size-4" />PDF técnico</BotaoLink>
          <BotaoLink href="/painel/investimento"><Wallet className="size-4" />Plano de investimento</BotaoLink>
        </div>
      </div>
      {demonstracao && <Aviso tom="alerta" titulo="Dados de demonstração">Este diagnóstico usa respostas fictícias para mostrar a plataforma.</Aviso>}

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Cartao className="flex flex-col items-center justify-center p-6">
          <p className="mb-2 text-sm text-texto-2">Pontuação de maturidade</p>
          <Medidor valor={res.pontuacao} faixa={res.faixa} />
        </Cartao>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metrica rotulo="Nível de risco" icone={ShieldAlert} valor={risco.rotulo} cor={`var(--${risco.tom})`}
            detalhe={res.criticos ? "Elevado pelos pontos críticos, mesmo que a nota geral seja maior." : "Calculado pela pontuação e pelos pontos críticos."} />
          <Metrica rotulo="Pontos críticos" icone={AlertOctagon} valor={res.criticos} cor={res.criticos ? "var(--perigo)" : undefined} detalhe="Exigem ação prioritária" />
          <Metrica rotulo="Informações verificáveis" icone={Gauge} valor={`${res.verificavelPct}%`} detalhe={CONFIANCA[res.confianca].rotulo} />
          <Metrica rotulo="Pontos a confirmar" icone={CircleHelp} valor={res.pontosNaoVerificados} detalhe="Respondidos com &quot;Não sei informar&quot;; não reduzem a nota" />
        </div>
      </div>

      {criticas.length > 0 && (
        <Aviso tom="perigo" icone={AlertOctagon} titulo={`${criticas.length} ${criticas.length === 1 ? "risco crítico exige" : "riscos críticos exigem"} atenção imediata`}>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">{criticas.map((f) => <li key={f.pergunta}>{f.texto} <span className="text-texto-3">({f.categoria}: {f.resposta})</span></li>)}</ul>
        </Aviso>
      )}

      <Cartao>
        <TituloCartao icone={Sparkles} titulo="O que identificamos na sua empresa" descricao="Resumo gerado a partir das suas respostas." />
        <div className="grid gap-6 p-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-3 text-[15px] leading-relaxed text-texto-2">{resumo.map((p) => <p key={p}>{p}</p>)}</div>
          <div>
            <p className="mb-2 text-sm font-medium">Pontos positivos</p>
            {res.positivos.length === 0 ? <p className="text-sm text-texto-3">Nenhuma prática relevante foi informada como plenamente adotada.</p> : (
              <ul className="space-y-2 text-sm text-texto-2">{res.positivos.slice(0, 6).map((p) => <li key={p.pergunta} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-sucesso" /><span><span className="text-texto">{p.resposta}</span><span className="block text-xs text-texto-3">{p.texto}</span></span></li>)}</ul>
            )}
          </div>
        </div>
      </Cartao>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao><TituloCartao icone={Target} titulo="Maturidade por área" descricao="0 a 100, só com respostas verificadas." /><div className="p-3"><RadarCategorias dados={res.categorias} /></div></Cartao>
        <Cartao><TituloCartao icone={Gauge} titulo="Pontuação por categoria" descricao="Cor pela faixa; o número aparece em cada barra." /><div className="p-5"><BarrasCategorias dados={res.categorias} /></div></Cartao>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Cartao><TituloCartao icone={Grid3x3} titulo="Matriz de riscos" descricao="Quantidade de fragilidades por impacto e exposição. Passe o mouse para ver quais." /><MatrizRisco retrato={retrato} /></Cartao>
        <Cartao>
          <TituloCartao icone={ShieldAlert} titulo="Fragilidades identificadas" descricao={`${res.fragilidades.length} no total, da mais grave para a menos grave.`} />
          <ul className="max-h-[360px] divide-y divide-borda overflow-y-auto p-2">
            {res.fragilidades.map((f) => (
              <li key={f.pergunta} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                <div><p>{f.texto}</p><p className="text-xs text-texto-3">{f.categoria} · {f.resposta}</p></div>
                <Selo tom={SEVERIDADE[f.severidade].tom}>{SEV_ROTULO[f.severidade]}</Selo>
              </li>
            ))}
          </ul>
        </Cartao>
      </div>

      <Cartao>
        <TituloCartao icone={CalendarRange} titulo="Linha do tempo sugerida" descricao="Nenhuma ação é agendada antes das que ela depende." />
        <div className="grid gap-4 p-5 md:grid-cols-4">
          {porPeriodo.map(({ p, itens }) => (
            <div key={p} className="rounded-xl border border-borda bg-fundo-2 p-4">
              <p className="text-sm font-semibold">{PERIODO[p].rotulo}</p><p className="text-xs text-texto-3">{PERIODO[p].prazo}</p>
              <ul className="mt-3 space-y-2 text-sm text-texto-2">
                {itens.length === 0 ? <li className="text-texto-3">Nada previsto</li> : itens.map((a) => <li key={a.rec.codigo} className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: `var(--${PRIORIDADE[a.prioridade].tom})` }} />{a.rec.titulo}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </Cartao>

      <div>
        <div className="mb-3 mt-8 flex items-end justify-between gap-3">
          <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Lightbulb className="size-5 text-primaria" />Recomendações ({recomendacoes.length})</h2>
            <p className="text-sm text-texto-2">Custos são estimativas de referência, sem fornecedor específico. Confira as premissas antes de decidir.</p></div>
          <Link href="/painel/plano" className="text-sm text-primaria hover:underline">Acompanhar no plano de ação</Link>
        </div>
        <div className="space-y-3">{recomendacoes.map((a, i) => <CartaoRecomendacao key={a.rec.codigo} a={a} recomendacoes={recomendacoes} aberta={i === 0} />)}</div>
        {recomendacoes.length === 0 && <p className="text-sm text-texto-2">As respostas não indicaram melhorias necessárias.</p>}
      </div>

      {res.naoVerificados.length > 0 && (
        <Cartao>
          <TituloCartao icone={CircleHelp} titulo="Pontos que precisam ser confirmados" descricao="Leve esta lista ao responsável de TI. Confirmar esses pontos aumenta a confiança do diagnóstico." />
          <ul className="grid gap-x-6 gap-y-2 p-5 text-sm text-texto-2 md:grid-cols-2">{res.naoVerificados.map((n) => <li key={n.pergunta} className="flex gap-2"><span className="text-texto-3">•</span>{n.texto} <span className="text-texto-3">({n.categoria})</span></li>)}</ul>
        </Cartao>
      )}
      <p className="pt-2 text-xs text-texto-3">Avaliação orientativa baseada nas respostas fornecidas e inspirada em boas práticas (NIST CSF, CIS Controls). Não é certificação, auditoria nem parecer jurídico.</p>
    </div>
  );
}
