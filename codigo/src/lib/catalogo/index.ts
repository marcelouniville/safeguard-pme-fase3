import { CATEGORIAS } from "./categorias";
import { PERGUNTAS } from "./perguntas";
import { RECOMENDACOES } from "./recomendacoes";
import type { Catalogo } from "./tipos";

export * from "./tipos";

/** Carga inicial (versão 1). Em execução, o catálogo vem do banco pela versão do diagnóstico. */
export const CATALOGO_INICIAL: Catalogo = {
  versao: 1,
  categorias: CATEGORIAS,
  perguntas: PERGUNTAS,
  recomendacoes: RECOMENDACOES,
};

/** Confere a consistência do catálogo; usado na carga e nos testes. */
export function validarCatalogo(c: Catalogo): string[] {
  const erros: string[] = [];
  const categorias = new Set(c.categorias.map((x) => x.codigo));
  const perguntas = new Map(c.perguntas.map((p) => [p.codigo, p]));
  if (perguntas.size !== c.perguntas.length) erros.push("Há códigos de pergunta repetidos.");
  for (const p of c.perguntas) {
    if (p.categoria && !categorias.has(p.categoria)) erros.push(`${p.codigo}: categoria ${p.categoria} inexistente.`);
    if (p.categoria && p.peso <= 0) erros.push(`${p.codigo}: pergunta pontuada sem peso.`);
    if ((p.tipo === "unica" || p.tipo === "multipla") && p.opcoes.length < 2) erros.push(`${p.codigo}: menos de duas opções.`);
    if (p.categoria && !p.opcoes.some((o) => o.natureza === "nao_sei")) erros.push(`${p.codigo}: pergunta técnica sem "Não sei informar".`);
    const opcoes = new Set(p.opcoes.map((o) => o.codigo));
    if (opcoes.size !== p.opcoes.length) erros.push(`${p.codigo}: opções repetidas.`);
    for (const regra of [...(p.condicao?.todas ?? []), ...(p.condicao?.alguma ?? [])]) {
      const alvo = perguntas.get(regra.pergunta);
      if (!alvo) erros.push(`${p.codigo}: condição aponta para ${regra.pergunta}, que não existe.`);
      else if (alvo.etapa > p.etapa || (alvo.etapa === p.etapa && alvo.ordem >= p.ordem)) {
        erros.push(`${p.codigo}: condição depende de pergunta posterior (${regra.pergunta}).`);
      } else {
        for (const cod of [...(regra.em ?? []), ...(regra.naoEm ?? [])]) {
          if (!alvo.opcoes.some((o) => o.codigo === cod)) erros.push(`${p.codigo}: opção ${cod} não existe em ${regra.pergunta}.`);
        }
      }
    }
  }
  const recs = new Set(c.recomendacoes.map((r) => r.codigo));
  for (const r of c.recomendacoes) {
    if (!categorias.has(r.categoria)) erros.push(`${r.codigo}: categoria inexistente.`);
    for (const d of r.dependencias) if (!recs.has(d)) erros.push(`${r.codigo}: dependência ${d} inexistente.`);
    for (const g of r.gatilho.perguntas) {
      const p = perguntas.get(g.codigo);
      if (!p) erros.push(`${r.codigo}: gatilho em ${g.codigo}, que não existe.`);
      else if (!p.categoria) erros.push(`${r.codigo}: gatilho em pergunta sem pontuação (${g.codigo}).`);
    }
  }
  return erros;
}
