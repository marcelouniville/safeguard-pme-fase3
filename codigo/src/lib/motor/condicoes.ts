import type { Catalogo, Condicao, Pergunta, RegraCondicao, Respostas, ValorResposta } from "../catalogo/tipos";

/** Códigos de opção escolhidos numa resposta (vazio para número, texto ou sem resposta). */
export function opcoesEscolhidas(valor: ValorResposta | undefined): string[] {
  return Array.isArray(valor) ? valor : [];
}

function regraVale(regra: RegraCondicao, respostas: Respostas): boolean {
  const escolhidas = opcoesEscolhidas(respostas[regra.pergunta]);
  if (regra.em && !regra.em.some((c) => escolhidas.includes(c))) return false;
  if (regra.naoEm && regra.naoEm.some((c) => escolhidas.includes(c))) return false;
  return true;
}

export function condicaoVale(condicao: Condicao | undefined, respostas: Respostas): boolean {
  if (!condicao) return true;
  if (condicao.todas && !condicao.todas.every((r) => regraVale(r, respostas))) return false;
  if (condicao.alguma && condicao.alguma.length > 0 && !condicao.alguma.some((r) => regraVale(r, respostas))) return false;
  return true;
}

/**
 * Perguntas que devem aparecer com as respostas atuais. Uma pergunta que depende de outra
 * escondida também fica escondida, para não sobrar resposta "órfã" de um caminho abandonado.
 */
export function perguntasVisiveis(catalogo: Catalogo, respostas: Respostas): Pergunta[] {
  const visiveis = new Set<string>();
  const ordenadas = [...catalogo.perguntas].sort((a, b) => a.etapa - b.etapa || a.ordem - b.ordem);
  const efetivas: Respostas = {};
  for (const p of ordenadas) {
    if (condicaoVale(p.condicao, efetivas)) {
      visiveis.add(p.codigo);
      if (respostas[p.codigo] !== undefined) efetivas[p.codigo] = respostas[p.codigo];
    }
  }
  return ordenadas.filter((p) => visiveis.has(p.codigo));
}

export function respostaPreenchida(p: Pergunta, valor: ValorResposta | undefined): boolean {
  if (valor === undefined || valor === null) return false;
  if (p.tipo === "unica" || p.tipo === "multipla") return Array.isArray(valor) && valor.length > 0;
  if (p.tipo === "texto") return typeof valor === "string" && valor.trim().length > 0;
  return typeof valor === "number" && Number.isFinite(valor) && valor >= 0;
}

/** Perguntas obrigatórias e visíveis que ainda estão sem resposta. */
export function pendencias(catalogo: Catalogo, respostas: Respostas): Pergunta[] {
  return perguntasVisiveis(catalogo, respostas).filter((p) => p.obrigatoria && !respostaPreenchida(p, respostas[p.codigo]));
}

/** Descarta respostas de perguntas que ficaram escondidas pelo caminho escolhido. */
export function respostasEfetivas(catalogo: Catalogo, respostas: Respostas): Respostas {
  const out: Respostas = {};
  for (const p of perguntasVisiveis(catalogo, respostas)) {
    if (respostas[p.codigo] !== undefined) out[p.codigo] = respostas[p.codigo];
  }
  return out;
}

/** Valida uma resposta contra a pergunta (usado no servidor antes de gravar). */
export function validarResposta(p: Pergunta, valor: unknown): { ok: true; valor: ValorResposta } | { ok: false; erro: string } {
  if (p.tipo === "unica" || p.tipo === "multipla") {
    if (!Array.isArray(valor) || valor.length === 0 || !valor.every((v) => typeof v === "string")) {
      return { ok: false, erro: "Escolha ao menos uma opção." };
    }
    const codigos = new Set(p.opcoes.map((o) => o.codigo));
    const escolhidas = [...new Set(valor as string[])];
    if (!escolhidas.every((c) => codigos.has(c))) return { ok: false, erro: "Opção inválida." };
    if (p.tipo === "unica" && escolhidas.length !== 1) return { ok: false, erro: "Escolha apenas uma opção." };
    const exclusivas = p.opcoes.filter((o) => o.exclusiva).map((o) => o.codigo);
    if (escolhidas.length > 1 && escolhidas.some((c) => exclusivas.includes(c))) {
      return { ok: false, erro: "Essa opção não pode ser combinada com outras." };
    }
    return { ok: true, valor: escolhidas };
  }
  if (p.tipo === "texto") {
    if (typeof valor !== "string") return { ok: false, erro: "Texto inválido." };
    const t = valor.trim().replace(/\s+/g, " ");
    if (t.length === 0 || t.length > 150) return { ok: false, erro: "Informe entre 1 e 150 caracteres." };
    return { ok: true, valor: t };
  }
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0 || valor > 100_000_000) {
    return { ok: false, erro: "Informe um valor válido." };
  }
  return { ok: true, valor: Math.round(valor) };
}
