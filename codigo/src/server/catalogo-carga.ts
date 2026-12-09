// Grava e lê um catálogo de regras no banco. Sem "server-only" para poder ser usado pelo
// script de carga (db/seed.ts) e pelo painel administrativo.
import type { Catalogo, Categoria, Pergunta, Recomendacao } from "../lib/catalogo/tipos";

export interface Executor {
  consultar<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  executar(sql: string, params?: unknown[]): Promise<{ insertId: number; affectedRows: number }>;
}

const j = (v: unknown) => JSON.stringify(v);
const parse = <T,>(v: unknown): T => (typeof v === "string" ? JSON.parse(v) : v) as T;

/** Insere categorias, perguntas, opções e recomendações numa versão em rascunho. */
export async function gravarCatalogo(db: Executor, idVersao: number, c: Catalogo): Promise<void> {
  const idsCategoria = new Map<string, number>();
  for (const cat of c.categorias) {
    const r = await db.executar(
      "INSERT INTO categoria (id_versao, codigo, nome, descricao, peso, icone, ordem) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [idVersao, cat.codigo, cat.nome, cat.descricao, cat.peso, cat.icone, cat.ordem],
    );
    idsCategoria.set(cat.codigo, r.insertId);
  }
  for (const p of c.perguntas) {
    const r = await db.executar(
      `INSERT INTO pergunta (id_versao, codigo, etapa, id_categoria, tipo, texto, explicacao, termo, termo_ajuda,
         peso, contexto, condicao, obrigatoria, ordem, icone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [idVersao, p.codigo, p.etapa, p.categoria ? idsCategoria.get(p.categoria) ?? null : null, p.tipo, p.texto, p.explicacao,
        p.termo?.nome ?? null, p.termo?.ajuda ?? null, p.peso, p.contexto ?? null, p.condicao ? j(p.condicao) : null,
        p.obrigatoria, p.ordem, p.icone ?? null],
    );
    let ordem = 1;
    for (const o of p.opcoes) {
      await db.executar(
        "INSERT INTO opcao (id_pergunta, codigo, rotulo, natureza, valor, exclusiva, ordem) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [r.insertId, o.codigo, o.rotulo, o.natureza, o.valor, Boolean(o.exclusiva), ordem++],
      );
    }
  }
  for (const rec of c.recomendacoes) {
    await db.executar(
      `INSERT INTO recomendacao (id_versao, codigo, id_categoria, titulo, problema, risco, solucao, porque, beneficios,
         impacto, prioridade_base, dificuldade, prazo_dias, requer_especialista, custo, premissas, dependencias, gatilho)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [idVersao, rec.codigo, idsCategoria.get(rec.categoria), rec.titulo, rec.problema, rec.risco, rec.solucao, rec.porque,
        j(rec.beneficios), rec.impacto, rec.prioridadeBase, rec.dificuldade, rec.prazoDias, rec.requerEspecialista,
        j(rec.custo), rec.premissas, j(rec.dependencias), j(rec.gatilho)],
    );
  }
}

/** Lê o catálogo completo de uma versão. */
export async function lerCatalogo(db: Executor, idVersao: number): Promise<Catalogo> {
  const [versao] = await db.consultar<{ numero: number }>("SELECT numero FROM versao_regras WHERE id_versao = ?", [idVersao]);
  if (!versao) throw new Error(`Versão de regras ${idVersao} não encontrada.`);
  const cats = await db.consultar<Record<string, unknown>>(
    "SELECT id_categoria, codigo, nome, descricao, peso, icone, ordem FROM categoria WHERE id_versao = ? ORDER BY ordem", [idVersao]);
  const codCat = new Map(cats.map((c) => [Number(c.id_categoria), String(c.codigo)]));
  const categorias: Categoria[] = cats.map((c) => ({
    codigo: String(c.codigo), nome: String(c.nome), descricao: String(c.descricao), peso: Number(c.peso),
    icone: String(c.icone), ordem: Number(c.ordem),
  }));
  const pergs = await db.consultar<Record<string, unknown>>(
    "SELECT * FROM pergunta WHERE id_versao = ? ORDER BY etapa, ordem", [idVersao]);
  const opcs = await db.consultar<Record<string, unknown>>(
    `SELECT o.* FROM opcao o JOIN pergunta p ON p.id_pergunta = o.id_pergunta WHERE p.id_versao = ? ORDER BY o.id_pergunta, o.ordem`,
    [idVersao]);
  const porPergunta = new Map<number, Record<string, unknown>[]>();
  for (const o of opcs) {
    const k = Number(o.id_pergunta);
    porPergunta.set(k, [...(porPergunta.get(k) ?? []), o]);
  }
  const perguntas: Pergunta[] = pergs.map((p) => ({
    codigo: String(p.codigo), etapa: Number(p.etapa),
    categoria: p.id_categoria == null ? null : codCat.get(Number(p.id_categoria)) ?? null,
    tipo: p.tipo as Pergunta["tipo"], texto: String(p.texto), explicacao: String(p.explicacao),
    termo: p.termo ? { nome: String(p.termo), ajuda: String(p.termo_ajuda) } : undefined,
    peso: Number(p.peso), contexto: (p.contexto ?? undefined) as Pergunta["contexto"],
    condicao: p.condicao ? parse(p.condicao) : undefined, obrigatoria: Boolean(p.obrigatoria), ordem: Number(p.ordem),
    icone: p.icone ? String(p.icone) : undefined,
    opcoes: (porPergunta.get(Number(p.id_pergunta)) ?? []).map((o) => ({
      codigo: String(o.codigo), rotulo: String(o.rotulo), natureza: o.natureza as Pergunta["opcoes"][number]["natureza"],
      valor: o.valor == null ? null : Number(o.valor), exclusiva: Boolean(o.exclusiva) || undefined,
    })),
  }));
  const recs = await db.consultar<Record<string, unknown>>("SELECT * FROM recomendacao WHERE id_versao = ? ORDER BY id_recomendacao", [idVersao]);
  const recomendacoes: Recomendacao[] = recs.map((r) => ({
    codigo: String(r.codigo), categoria: codCat.get(Number(r.id_categoria)) ?? "", titulo: String(r.titulo),
    problema: String(r.problema), risco: String(r.risco), solucao: String(r.solucao), porque: String(r.porque),
    beneficios: parse(r.beneficios), impacto: String(r.impacto), prioridadeBase: r.prioridade_base as Recomendacao["prioridadeBase"],
    dificuldade: r.dificuldade as Recomendacao["dificuldade"], prazoDias: Number(r.prazo_dias),
    requerEspecialista: Boolean(r.requer_especialista), custo: parse(r.custo), premissas: String(r.premissas),
    dependencias: parse(r.dependencias), gatilho: parse(r.gatilho),
  }));
  return { versao: Number(versao.numero), categorias, perguntas, recomendacoes };
}
