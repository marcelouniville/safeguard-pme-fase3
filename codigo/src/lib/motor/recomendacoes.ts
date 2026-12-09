import type { Catalogo, Faixa, ParametrosCusto, Prioridade, Recomendacao, Respostas } from "../catalogo/tipos";
import { avaliar, type ResultadoAvaliacao, type Severidade } from "./avaliacao";
import { opcoesEscolhidas } from "./condicoes";

export type Periodo = "imediato" | "curto" | "medio" | "longo";

export interface Porte {
  colaboradores: number;
  computadores: number;
  computadoresEstimado: boolean;
}

export interface CustoEstimado {
  inicial: Faixa;
  mensal: Faixa;
  /** Ponto médio usado para comparar alternativas. */
  inicialEstimado: number;
  mensalEstimado: number;
  gratuito: boolean;
}

export interface RecomendacaoAplicada {
  rec: Recomendacao;
  prioridade: Prioridade;
  /** Soma das gravidades das fragilidades que esta melhoria trata. */
  beneficio: number;
  /** Perguntas fragilizadas que a melhoria resolve (base da pontuação projetada). */
  perguntas: string[];
  custo: CustoEstimado;
  periodo: Periodo;
  motivos: string[];
  alinhadaObjetivo: boolean;
}

const MEIO_COLABORADORES: Record<string, number> = {
  ate5: 4, "6a20": 13, "21a50": 35, "51a100": 75, "101a250": 175, "251a500": 375, mais500: 600,
};
const MEIO_COMPUTADORES: Record<string, number> = {
  ate5: 4, "6a20": 13, "21a50": 35, "51a100": 75, "101a250": 175, mais250: 300,
};

export function porteDe(r: Respostas): Porte {
  const colaboradores = MEIO_COLABORADORES[opcoesEscolhidas(r.colaboradores)[0] ?? ""] ?? 10;
  const comp = MEIO_COMPUTADORES[opcoesEscolhidas(r.computadores)[0] ?? ""];
  return comp
    ? { colaboradores, computadores: comp, computadoresEstimado: false }
    : { colaboradores, computadores: Math.max(1, Math.round(colaboradores * 0.9)), computadoresEstimado: true };
}

function somaFaixa(f: { base: Faixa; porColaborador?: Faixa; porComputador?: Faixa } | undefined, porte: Porte): Faixa {
  if (!f) return { min: 0, max: 0 };
  const min = f.base.min + (f.porColaborador?.min ?? 0) * porte.colaboradores + (f.porComputador?.min ?? 0) * porte.computadores;
  const max = f.base.max + (f.porColaborador?.max ?? 0) * porte.colaboradores + (f.porComputador?.max ?? 0) * porte.computadores;
  return { min: Math.round(min), max: Math.round(max) };
}

export function estimarCusto(custo: ParametrosCusto, porte: Porte): CustoEstimado {
  const inicial = somaFaixa(custo.inicial, porte);
  const mensal = somaFaixa(custo.mensal, porte);
  return {
    inicial, mensal,
    inicialEstimado: Math.round((inicial.min + inicial.max) / 2),
    mensalEstimado: Math.round((mensal.min + mensal.max) / 2),
    gratuito: Boolean(custo.gratuito) || (inicial.max === 0 && mensal.max === 0),
  };
}

const NIVEIS: Prioridade[] = ["baixa", "media", "alta", "critica"];
const subir = (p: Prioridade, n = 1): Prioridade => NIVEIS[Math.min(3, NIVEIS.indexOf(p) + n)];
const maior = (a: Prioridade, b: Prioridade): Prioridade => (NIVEIS.indexOf(a) >= NIVEIS.indexOf(b) ? a : b);
const deSeveridade = (s: Severidade): Prioridade => s;

const OBJETIVO_CATEGORIAS: Record<string, string[]> = {
  perda_dados: ["backup"], seguranca_geral: [], interrupcoes: ["continuidade", "backup", "infraestrutura"],
  dados_clientes: ["dados", "acessos"], modernizar: ["infraestrutura", "dispositivos"],
  golpes: ["email", "acessos"], organizar_ti: ["gestao", "infraestrutura"],
};
const INCIDENTE_CATEGORIAS: Record<string, string[]> = {
  ransomware: ["backup"], perda_arquivos: ["backup"], email_invadido: ["acessos", "email"],
  golpe_financeiro: ["email"], ex_colaborador: ["acessos"], vazamento: ["dados", "acessos"],
  indisponibilidade: ["continuidade"], virus: ["dispositivos"],
};

export function periodoDe(prioridade: Prioridade, rec: Recomendacao): Periodo {
  if ((prioridade === "critica" || prioridade === "alta") && rec.dificuldade === "baixa" && rec.prazoDias <= 7) return "imediato";
  if (prioridade === "critica" && rec.prazoDias <= 30) return "curto";
  if (prioridade === "alta" && rec.prazoDias <= 30) return "curto";
  if (prioridade === "critica" || prioridade === "alta" || rec.prazoDias <= 60) return "medio";
  return "longo";
}
const ORDEM_PERIODO: Periodo[] = ["imediato", "curto", "medio", "longo"];

/** Recomendações disparadas pelas respostas, com prioridade, benefício, custo e período. */
export function gerarRecomendacoes(catalogo: Catalogo, respostas: Respostas, resultado: ResultadoAvaliacao): RecomendacaoAplicada[] {
  const porte = porteDe(respostas);
  const porPergunta = new Map(resultado.fragilidades.map((f) => [f.pergunta, f]));
  const objetivos = opcoesEscolhidas(respostas.objetivo);
  const categoriasObjetivo = new Set(objetivos.flatMap((o) => OBJETIVO_CATEGORIAS[o] ?? []));
  const incidentes = opcoesEscolhidas(respostas.incidentes);
  const categoriasIncidente = new Set(incidentes.flatMap((i) => INCIDENTE_CATEGORIAS[i] ?? []));
  const fraude = opcoesEscolhidas(respostas.tentativas_fraude)[0] === "sim";

  const aplicadas: RecomendacaoAplicada[] = [];
  for (const rec of catalogo.recomendacoes) {
    const casadas = rec.gatilho.perguntas
      .map((g) => ({ g, f: porPergunta.get(g.codigo) }))
      .filter((x) => x.f && x.f.valor <= x.g.ate)
      .map((x) => x.f!);
    const porIncerteza = rec.gatilho.naoVerificadosMin !== undefined && resultado.pontosNaoVerificados >= rec.gatilho.naoVerificadosMin;
    if (casadas.length === 0 && !porIncerteza) continue;

    const motivos: string[] = casadas.map((f) => `${f.texto} Resposta: ${f.resposta}.`);
    if (porIncerteza) motivos.push(`${resultado.pontosNaoVerificados} pontos do questionário não puderam ser verificados.`);

    let prioridade: Prioridade = casadas.length
      ? casadas.map((f) => deSeveridade(f.severidade)).reduce(maior)
      : "media";
    // A prioridade-base do catálogo funciona como piso, um nível abaixo dela.
    prioridade = maior(prioridade, NIVEIS[Math.max(0, NIVEIS.indexOf(rec.prioridadeBase) - 1)]);
    if (categoriasIncidente.has(rec.categoria) && casadas.length) {
      prioridade = subir(prioridade);
      motivos.push("A empresa informou já ter enfrentado um incidente relacionado.");
    }
    if (fraude && rec.codigo === "confirmacao_pagamentos") prioridade = subir(prioridade);

    aplicadas.push({
      rec, prioridade,
      beneficio: Math.round(casadas.reduce((s, f) => s + f.gravidade, 0) * 100) / 100 || 0.5,
      perguntas: casadas.map((f) => f.pergunta),
      custo: estimarCusto(rec.custo, porte),
      periodo: "longo", motivos,
      alinhadaObjetivo: objetivos.includes("seguranca_geral") || categoriasObjetivo.has(rec.categoria),
    });
  }

  // Período: pela prioridade, e nunca antes de uma dependência que também está no plano.
  const porCodigo = new Map(aplicadas.map((a) => [a.rec.codigo, a]));
  for (const a of aplicadas) a.periodo = periodoDe(a.prioridade, a.rec);
  for (let i = 0; i < 3; i++) {
    for (const a of aplicadas) {
      for (const dep of a.rec.dependencias) {
        const d = porCodigo.get(dep);
        if (d && ORDEM_PERIODO.indexOf(d.periodo) > ORDEM_PERIODO.indexOf(a.periodo)) a.periodo = d.periodo;
      }
    }
  }

  return aplicadas.sort(
    (a, b) =>
      NIVEIS.indexOf(b.prioridade) - NIVEIS.indexOf(a.prioridade) ||
      Number(b.alinhadaObjetivo) - Number(a.alinhadaObjetivo) ||
      b.beneficio - a.beneficio ||
      a.custo.inicialEstimado - b.custo.inicialEstimado,
  );
}

/** Pontuação projetada: refaz a avaliação supondo as melhorias implementadas corretamente. */
export function projetarPontuacao(catalogo: Catalogo, respostas: Respostas, selecionadas: RecomendacaoAplicada[]): ResultadoAvaliacao {
  const ajustadas: Respostas = { ...respostas };
  for (const a of selecionadas) {
    for (const codigo of a.perguntas) {
      const p = catalogo.perguntas.find((x) => x.codigo === codigo);
      if (!p) continue;
      const melhor = p.opcoes
        .filter((o) => o.natureza === "pontua" && o.valor !== null)
        .sort((x, y) => (y.valor as number) - (x.valor as number))[0];
      if (melhor) ajustadas[codigo] = [melhor.codigo];
    }
  }
  return avaliar(catalogo, ajustadas);
}
