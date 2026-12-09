import type { Catalogo, Respostas } from "../catalogo/tipos";
import { avaliar, type ResultadoAvaliacao } from "./avaliacao";
import { respostasEfetivas } from "./condicoes";
import { montarCenarios, orcamentoDe, type Cenario, type Orcamento } from "./orcamento";
import { gerarRecomendacoes, porteDe, type Porte, type RecomendacaoAplicada } from "./recomendacoes";
import { gerarResumo } from "./resumo";

export * from "./avaliacao";
export * from "./condicoes";
export * from "./orcamento";
export * from "./recomendacoes";
export * from "./resumo";

export interface DiagnosticoCompleto {
  resultado: ResultadoAvaliacao;
  recomendacoes: RecomendacaoAplicada[];
  cenarios: Cenario[];
  orcamento: Orcamento;
  porte: Porte;
  resumo: string[];
}

/** Ponto de entrada do motor: tudo o que o dashboard, o PDF e o assistente usam. */
export function diagnosticar(catalogo: Catalogo, respostasBrutas: Respostas, orcamentoAjustado?: Partial<Orcamento>): DiagnosticoCompleto {
  const respostas = respostasEfetivas(catalogo, respostasBrutas);
  const resultado = avaliar(catalogo, respostas);
  const recomendacoes = gerarRecomendacoes(catalogo, respostas, resultado);
  const orcamento = { ...orcamentoDe(respostas), ...orcamentoAjustado };
  const cenarios = montarCenarios(catalogo, respostas, recomendacoes, resultado.fragilidades, orcamento, resultado.pontuacao);
  return { resultado, recomendacoes, cenarios, orcamento, porte: porteDe(respostas), resumo: gerarResumo(resultado, respostas, recomendacoes) };
}
