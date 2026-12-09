import type { Catalogo, Prioridade, Respostas } from "../catalogo/tipos";
import type { Fragilidade } from "./avaliacao";
import { opcoesEscolhidas } from "./condicoes";
import { projetarPontuacao, type RecomendacaoAplicada } from "./recomendacoes";

export interface Orcamento {
  /** Valor inicial disponível em reais; null quando não há orçamento definido. */
  inicial: number | null;
  /** Limite mensal em reais; null quando não informado. */
  mensal: number | null;
  rotulo: string;
  rotuloMensal: string;
}

const FAIXAS_INICIAL: Record<string, { valor: number; rotulo: string }> = {
  ate500: { valor: 500, rotulo: "Até R$ 500" },
  "500a1000": { valor: 1000, rotulo: "De R$ 500 a R$ 1.000" },
  "1000a3000": { valor: 3000, rotulo: "De R$ 1.000 a R$ 3.000" },
  "3000a5000": { valor: 5000, rotulo: "De R$ 3.000 a R$ 5.000" },
  "5000a10000": { valor: 10000, rotulo: "De R$ 5.000 a R$ 10.000" },
  "10000a20000": { valor: 20000, rotulo: "De R$ 10.000 a R$ 20.000" },
  "20000a50000": { valor: 50000, rotulo: "De R$ 20.000 a R$ 50.000" },
  mais50000: { valor: 80000, rotulo: "Acima de R$ 50.000" },
};
const FAIXAS_MENSAL: Record<string, { valor: number; rotulo: string }> = {
  nao: { valor: 0, rotulo: "Sem disponibilidade mensal" },
  ate300: { valor: 300, rotulo: "Até R$ 300 por mês" },
  "300a1000": { valor: 1000, rotulo: "De R$ 300 a R$ 1.000 por mês" },
  "1000a3000": { valor: 3000, rotulo: "De R$ 1.000 a R$ 3.000 por mês" },
  mais3000: { valor: 5000, rotulo: "Acima de R$ 3.000 por mês" },
};

/** Orçamento declarado. Para faixas, usa o teto da faixa (o próprio usuário pode ajustar no simulador). */
export function orcamentoDe(r: Respostas): Orcamento {
  const escolha = opcoesEscolhidas(r.orcamento)[0];
  let inicial: number | null = null;
  let rotulo = "Não definido";
  if (escolha === "personalizado" && typeof r.orcamento_valor === "number") {
    inicial = Math.round(r.orcamento_valor / 100);
    rotulo = formatarReais(inicial);
  } else if (escolha && FAIXAS_INICIAL[escolha]) {
    inicial = FAIXAS_INICIAL[escolha].valor;
    rotulo = FAIXAS_INICIAL[escolha].rotulo;
  }
  const m = FAIXAS_MENSAL[opcoesEscolhidas(r.mensal_disponivel)[0] ?? ""];
  return { inicial, mensal: m ? m.valor : null, rotulo, rotuloMensal: m ? m.rotulo : "Não informado" };
}

export function formatarReais(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

export type TipoCenario = "essencial" | "custo_beneficio" | "avancado";

export interface Cenario {
  tipo: TipoCenario;
  titulo: string;
  descricao: string;
  itens: RecomendacaoAplicada[];
  futuras: RecomendacaoAplicada[];
  totalInicial: { min: number; max: number; estimado: number };
  totalMensal: { min: number; max: number; estimado: number };
  saldo: number | null;
  excedeOrcamento: boolean;
  excedeMensal: boolean;
  riscosRemanescentes: Fragilidade[];
  pontuacaoAtual: number;
  pontuacaoProjetada: number;
}

const PESO_PRIORIDADE: Record<Prioridade, number> = { critica: 8, alta: 4, media: 2, baixa: 1 };

/** Fecha o conjunto com as dependências, na ordem em que precisam ser feitas. */
function comDependencias(escolhidas: RecomendacaoAplicada[], todas: RecomendacaoAplicada[]): RecomendacaoAplicada[] {
  const porCodigo = new Map(todas.map((a) => [a.rec.codigo, a]));
  const out: RecomendacaoAplicada[] = [];
  const vistos = new Set<string>();
  const visitar = (a: RecomendacaoAplicada) => {
    if (vistos.has(a.rec.codigo)) return;
    vistos.add(a.rec.codigo);
    for (const d of a.rec.dependencias) {
      const dep = porCodigo.get(d);
      if (dep) visitar(dep);
    }
    out.push(a);
  };
  escolhidas.forEach(visitar);
  return out;
}

function grupoCusto(itens: RecomendacaoAplicada[]) {
  return {
    inicial: itens.reduce((s, a) => s + a.custo.inicialEstimado, 0),
    mensal: itens.reduce((s, a) => s + a.custo.mensalEstimado, 0),
  };
}

/** Seleção gulosa dentro do orçamento: cada candidata entra com as dependências que faltam. */
function selecionar(
  candidatas: RecomendacaoAplicada[], todas: RecomendacaoAplicada[], orc: Orcamento,
  ordem: (a: RecomendacaoAplicada, b: RecomendacaoAplicada) => number, custo: "min" | "estimado",
): RecomendacaoAplicada[] {
  const valor = (a: RecomendacaoAplicada) => (custo === "min" ? a.custo.inicial.min : a.custo.inicialEstimado);
  const mensal = (a: RecomendacaoAplicada) => (custo === "min" ? a.custo.mensal.min : a.custo.mensalEstimado);
  const escolhidas: RecomendacaoAplicada[] = [];
  let gasto = 0;
  let gastoMensal = 0;
  for (const c of [...candidatas].sort(ordem)) {
    if (escolhidas.some((e) => e.rec.codigo === c.rec.codigo)) continue;
    const pacote = comDependencias([c], todas).filter((x) => !escolhidas.some((e) => e.rec.codigo === x.rec.codigo));
    const custoPacote = pacote.reduce((s, x) => s + valor(x), 0);
    const mensalPacote = pacote.reduce((s, x) => s + mensal(x), 0);
    const cabe = orc.inicial === null || gasto + custoPacote <= orc.inicial;
    const cabeMensal = orc.mensal === null || mensalPacote === 0 || gastoMensal + mensalPacote <= orc.mensal;
    if (cabe && cabeMensal) {
      escolhidas.push(...pacote);
      gasto += custoPacote;
      gastoMensal += mensalPacote;
    }
  }
  return comDependencias(escolhidas, todas);
}

const razao = (a: RecomendacaoAplicada) =>
  (a.beneficio * PESO_PRIORIDADE[a.prioridade] * (a.alinhadaObjetivo ? 1.15 : 1)) /
  (a.custo.inicialEstimado + 6 * a.custo.mensalEstimado + 100);

export function montarCenario(
  tipo: TipoCenario, catalogo: Catalogo, respostas: Respostas, recs: RecomendacaoAplicada[],
  fragilidades: Fragilidade[], orc: Orcamento, pontuacaoAtual: number,
): Cenario {
  const gratuitas = recs.filter((a) => a.custo.gratuito || (a.custo.inicial.min === 0 && a.custo.mensal.min === 0));
  let itens: RecomendacaoAplicada[];
  let titulo: string;
  let descricao: string;

  if (tipo === "essencial") {
    titulo = "Proteção essencial";
    descricao = "Ações prioritárias com o menor investimento possível, focadas nos riscos mais relevantes.";
    // Só o que é crítico, mais o que não custa nada; dentro do orçamento pelo custo estimado.
    const criticas = recs.filter((a) => a.prioridade === "critica");
    const semCusto = gratuitas.filter((a) => a.prioridade !== "baixa");
    itens = selecionar([...semCusto, ...criticas], recs, orc,
      (a, b) => Number(b.prioridade === "critica") - Number(a.prioridade === "critica") || a.custo.inicialEstimado - b.custo.inicialEstimado, "estimado");
  } else if (tipo === "custo_beneficio") {
    titulo = "Melhor custo-benefício";
    descricao = orc.inicial === null
      ? "Sem orçamento definido: combina as melhorias de maior retorno com custo estimado de até R$ 1.500 cada."
      : "Combinação equilibrada que busca o maior benefício dentro do orçamento informado.";
    const candidatas = orc.inicial === null ? recs.filter((a) => a.custo.inicialEstimado <= 1500 && a.prioridade !== "baixa") : recs;
    itens = selecionar(candidatas, recs, orc, (a, b) => razao(b) - razao(a), "estimado");
  } else {
    titulo = "Proteção avançada";
    descricao = "Plano completo com todas as melhorias recomendadas. Pode ultrapassar o orçamento informado.";
    itens = comDependencias(recs, recs);
  }

  const escolhidos = new Set(itens.map((a) => a.rec.codigo));
  const futuras = recs.filter((a) => !escolhidos.has(a.rec.codigo));
  const tratadas = new Set(itens.flatMap((a) => a.perguntas));
  const riscosRemanescentes = fragilidades.filter(
    (f) => (f.severidade === "critica" || f.severidade === "alta") && !tratadas.has(f.pergunta),
  );
  const { inicial, mensal } = grupoCusto(itens);
  const projetado = projetarPontuacao(catalogo, respostas, itens);

  return {
    tipo, titulo, descricao, itens, futuras,
    totalInicial: { min: itens.reduce((s, a) => s + a.custo.inicial.min, 0), max: itens.reduce((s, a) => s + a.custo.inicial.max, 0), estimado: inicial },
    totalMensal: { min: itens.reduce((s, a) => s + a.custo.mensal.min, 0), max: itens.reduce((s, a) => s + a.custo.mensal.max, 0), estimado: mensal },
    saldo: orc.inicial === null ? null : orc.inicial - inicial,
    excedeOrcamento: orc.inicial !== null && inicial > orc.inicial,
    excedeMensal: orc.mensal !== null && mensal > orc.mensal,
    riscosRemanescentes, pontuacaoAtual, pontuacaoProjetada: projetado.pontuacao,
  };
}

export function montarCenarios(
  catalogo: Catalogo, respostas: Respostas, recs: RecomendacaoAplicada[], fragilidades: Fragilidade[],
  orc: Orcamento, pontuacaoAtual: number,
): Cenario[] {
  return (["essencial", "custo_beneficio", "avancado"] as TipoCenario[]).map((t) =>
    montarCenario(t, catalogo, respostas, recs, fragilidades, orc, pontuacaoAtual),
  );
}

/** Plano personalizado do simulador: seleção manual, com as dependências incluídas. */
export function planoPersonalizado(
  catalogo: Catalogo, respostas: Respostas, recs: RecomendacaoAplicada[], fragilidades: Fragilidade[],
  codigos: string[], orc: Orcamento, pontuacaoAtual: number,
): Cenario {
  const base = montarCenario("custo_beneficio", catalogo, respostas, recs, fragilidades, orc, pontuacaoAtual);
  const itens = comDependencias(recs.filter((a) => codigos.includes(a.rec.codigo)), recs);
  const escolhidos = new Set(itens.map((a) => a.rec.codigo));
  const tratadas = new Set(itens.flatMap((a) => a.perguntas));
  const { inicial, mensal } = grupoCusto(itens);
  return {
    ...base, titulo: "Plano personalizado", descricao: "Melhorias escolhidas manualmente.", itens,
    futuras: recs.filter((a) => !escolhidos.has(a.rec.codigo)),
    totalInicial: { min: itens.reduce((s, a) => s + a.custo.inicial.min, 0), max: itens.reduce((s, a) => s + a.custo.inicial.max, 0), estimado: inicial },
    totalMensal: { min: itens.reduce((s, a) => s + a.custo.mensal.min, 0), max: itens.reduce((s, a) => s + a.custo.mensal.max, 0), estimado: mensal },
    saldo: orc.inicial === null ? null : orc.inicial - inicial,
    excedeOrcamento: orc.inicial !== null && inicial > orc.inicial,
    excedeMensal: orc.mensal !== null && mensal > orc.mensal,
    riscosRemanescentes: fragilidades.filter((f) => (f.severidade === "critica" || f.severidade === "alta") && !tratadas.has(f.pergunta)),
    pontuacaoProjetada: projetarPontuacao(catalogo, respostas, itens).pontuacao,
  };
}
