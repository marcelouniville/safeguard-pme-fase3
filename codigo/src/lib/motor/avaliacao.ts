import type { Catalogo, Contexto, Opcao, Pergunta, Respostas } from "../catalogo/tipos";
import { opcoesEscolhidas, perguntasVisiveis } from "./condicoes";

export type Severidade = "critica" | "alta" | "media" | "baixa";
export type NivelRisco = "critico" | "alto" | "moderado" | "baixo";
export type Confianca = "alta" | "media" | "baixa";

export interface Fragilidade {
  pergunta: string;
  texto: string;
  categoria: string;
  resposta: string;
  valor: number;
  pesoEfetivo: number;
  gravidade: number;
  severidade: Severidade;
}
export interface PontoVerificar {
  pergunta: string;
  texto: string;
  categoria: string;
  pesoEfetivo: number;
}
export interface PontoPositivo {
  pergunta: string;
  texto: string;
  categoria: string;
  resposta: string;
}
export interface ResultadoCategoria {
  codigo: string;
  nome: string;
  peso: number;
  pontuacao: number | null;
  verificavelPct: number;
  aplicavel: boolean;
  fragilidades: number;
}
export interface ResultadoAvaliacao {
  versaoRegras: number;
  pontuacao: number;
  faixa: string;
  nivelRisco: NivelRisco;
  confianca: Confianca;
  verificavelPct: number;
  pontosNaoVerificados: number;
  categorias: ResultadoCategoria[];
  fragilidades: Fragilidade[];
  criticos: number;
  positivos: PontoPositivo[];
  naoVerificados: PontoVerificar[];
  multiplicadores: Record<Contexto, number>;
}

export const FAIXAS = [
  { min: 0, max: 20, nome: "Situação crítica" },
  { min: 21, max: 40, nome: "Nível de proteção baixo" },
  { min: 41, max: 60, nome: "Nível de proteção moderado" },
  { min: 61, max: 80, nome: "Nível de proteção bom" },
  { min: 81, max: 100, nome: "Nível de proteção avançado" },
] as const;

export function faixaDe(pontuacao: number): string {
  return FAIXAS.find((f) => pontuacao >= f.min && pontuacao <= f.max)?.nome ?? FAIXAS[0].nome;
}

/** Gravidade = peso efetivo x (1 - maturidade). Limites calibrados para que a ausência
 * total de uma prática de peso 4 ou mais seja sempre crítica. */
export function severidadeDe(gravidade: number): Severidade {
  if (gravidade >= 3.5) return "critica";
  if (gravidade >= 2) return "alta";
  if (gravidade >= 1) return "media";
  return "baixa";
}

const ORDEM_RISCO: NivelRisco[] = ["baixo", "moderado", "alto", "critico"];
export function nivelRiscoDe(pontuacao: number, criticos: number): NivelRisco {
  let base: NivelRisco = pontuacao <= 20 ? "critico" : pontuacao <= 40 ? "alto" : pontuacao <= 60 ? "moderado" : "baixo";
  // Riscos críticos continuam pesando mesmo com boa pontuação geral.
  const minimo: NivelRisco = criticos >= 4 ? "critico" : criticos >= 1 ? "alto" : "baixo";
  if (ORDEM_RISCO.indexOf(minimo) > ORDEM_RISCO.indexOf(base)) base = minimo;
  return base;
}

export function confiancaDe(verificavelPct: number): Confianca {
  return verificavelPct >= 85 ? "alta" : verificavelPct >= 60 ? "media" : "baixa";
}

/** Multiplicadores de contexto tirados do perfil da empresa (etapas 1, 7 e 9). */
export function multiplicadores(r: Respostas): Record<Contexto, number> {
  const um = (codigo: string) => opcoesEscolhidas(r[codigo])[0];
  const varios = (codigo: string) => opcoesEscolhidas(r[codigo]);

  const impacto = ({ para: 1.5, grande: 1.3, parcial: 1.0, baixo: 0.8, nao_sei: 1.15 } as Record<string, number>)[um("impacto_parada") ?? ""] ?? 1;
  const dependencia = ({ total: 1.4, alta: 1.25, media: 1.0, baixa: 0.85 } as Record<string, number>)[um("dependencia") ?? ""] ?? 1;
  const continuidade = Math.max(impacto, dependencia);

  const dados = varios("dados_sensiveis");
  let mDados = 1;
  if (dados.includes("saude") || dados.includes("financeiros")) mDados = 1.4;
  else if (dados.some((d) => ["pessoais", "funcionarios", "confidenciais"].includes(d))) mDados = 1.2;
  else if (dados.includes("nenhum")) mDados = 0.8;
  else if (dados.includes("nao_sei")) mDados = 1.1;

  const remotoResp = um("remoto");
  let remoto = remotoResp === "maioria" || remotoResp === "todos" ? 1.4 : remotoResp === "alguns" ? 1.15 : 1;
  if (remoto < 1.15 && um("unidades") && um("unidades") !== "1") remoto = 1.15;

  const incidentes = varios("incidentes");
  let financeiro = 1;
  if (um("tentativas_fraude") === "sim") financeiro = 1.3;
  if (incidentes.includes("golpe_financeiro")) financeiro = 1.4;

  return { continuidade, dados: mDados, remoto, financeiro };
}

function opcaoEscolhida(p: Pergunta, r: Respostas): Opcao | undefined {
  const c = opcoesEscolhidas(r[p.codigo])[0];
  return c ? p.opcoes.find((o) => o.codigo === c) : undefined;
}

/**
 * Avalia as respostas. Regras:
 *  - só perguntas visíveis e com categoria entram na nota;
 *  - "Não sei informar" não vale zero: sai da nota e conta como ponto não verificado;
 *  - "Não se aplica" sai da nota e da base de verificação;
 *  - nota da categoria = média ponderada (peso x contexto) das respostas verificadas;
 *  - nota geral = média das categorias pelo peso de cada categoria.
 */
export function avaliar(catalogo: Catalogo, respostas: Respostas): ResultadoAvaliacao {
  const mult = multiplicadores(respostas);
  const nomeCategoria = new Map(catalogo.categorias.map((c) => [c.codigo, c.nome]));
  const acumulado = new Map<string, { soma: number; verificado: number; verificadoBase: number; total: number; fragilidades: number }>();
  for (const c of catalogo.categorias) acumulado.set(c.codigo, { soma: 0, verificado: 0, verificadoBase: 0, total: 0, fragilidades: 0 });

  const fragilidades: Fragilidade[] = [];
  const positivos: PontoPositivo[] = [];
  const naoVerificados: PontoVerificar[] = [];

  for (const p of perguntasVisiveis(catalogo, respostas)) {
    if (!p.categoria || p.peso <= 0) continue;
    const opcao = opcaoEscolhida(p, respostas);
    if (!opcao) continue;
    const acc = acumulado.get(p.categoria);
    if (!acc) continue;
    const pesoEfetivo = Math.round(p.peso * (p.contexto ? mult[p.contexto] : 1) * 100) / 100;
    const categoria = nomeCategoria.get(p.categoria) ?? p.categoria;

    if (opcao.natureza === "nao_aplica" || opcao.natureza === "informativa") continue;
    acc.total += pesoEfetivo;
    if (opcao.natureza === "nao_sei" || opcao.valor === null) {
      naoVerificados.push({ pergunta: p.codigo, texto: p.texto, categoria, pesoEfetivo });
      continue;
    }
    acc.verificado += pesoEfetivo;
    acc.verificadoBase += p.peso;
    acc.soma += pesoEfetivo * opcao.valor;
    if (opcao.valor < 0.7) {
      const gravidade = Math.round(pesoEfetivo * (1 - opcao.valor) * 100) / 100;
      fragilidades.push({ pergunta: p.codigo, texto: p.texto, categoria, resposta: opcao.rotulo, valor: opcao.valor,
        pesoEfetivo, gravidade, severidade: severidadeDe(gravidade) });
      acc.fragilidades++;
    } else if (opcao.valor >= 0.9 && p.peso >= 2.5) {
      positivos.push({ pergunta: p.codigo, texto: p.texto, categoria, resposta: opcao.rotulo });
    }
  }

  const categorias: ResultadoCategoria[] = catalogo.categorias
    .slice()
    .sort((a, b) => a.ordem - b.ordem)
    .map((c) => {
      const acc = acumulado.get(c.codigo)!;
      const pontuacao = acc.verificado > 0 ? Math.round((100 * acc.soma) / acc.verificado) : null;
      // O contexto também muda o peso da categoria na nota geral: dentro dela os
      // multiplicadores se anulariam (todas as perguntas de backup sobem juntas).
      const fatorContexto = acc.verificadoBase > 0 ? acc.verificado / acc.verificadoBase : 1;
      return {
        codigo: c.codigo, nome: c.nome, peso: Math.round(c.peso * fatorContexto * 100) / 100, pontuacao,
        verificavelPct: acc.total > 0 ? Math.round((100 * acc.verificado) / acc.total) : 100,
        aplicavel: acc.total > 0, fragilidades: acc.fragilidades,
      };
    });

  const comNota = categorias.filter((c) => c.pontuacao !== null);
  const somaPesos = comNota.reduce((s, c) => s + c.peso, 0);
  const pontuacao = somaPesos > 0 ? Math.round(comNota.reduce((s, c) => s + c.peso * (c.pontuacao as number), 0) / somaPesos) : 0;

  let verificado = 0;
  let total = 0;
  for (const acc of acumulado.values()) {
    verificado += acc.verificado;
    total += acc.total;
  }
  const verificavelPct = total > 0 ? Math.round((100 * verificado) / total) : 0;

  fragilidades.sort((a, b) => b.gravidade - a.gravidade);
  naoVerificados.sort((a, b) => b.pesoEfetivo - a.pesoEfetivo);
  const criticos = fragilidades.filter((f) => f.severidade === "critica").length;

  return {
    versaoRegras: catalogo.versao, pontuacao, faixa: faixaDe(pontuacao), nivelRisco: nivelRiscoDe(pontuacao, criticos),
    confianca: confiancaDe(verificavelPct), verificavelPct, pontosNaoVerificados: naoVerificados.length,
    categorias, fragilidades, criticos, positivos, naoVerificados, multiplicadores: mult,
  };
}
