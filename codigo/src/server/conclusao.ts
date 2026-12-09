// Conclusão de um diagnóstico: roda o motor, grava o retrato do resultado, as notas por
// categoria e o plano de ação. Sem "server-only" para ser reutilizado pelo seed.
import type { Catalogo, Respostas } from "../lib/catalogo/tipos";
import { diagnosticar, type DiagnosticoCompleto } from "../lib/motor";
import type { Executor } from "./catalogo-carga";

export interface Retrato extends DiagnosticoCompleto {
  respostas: Respostas;
  geradoEm: string;
}

/** Lê as respostas gravadas de um diagnóstico, pelo código da pergunta. */
export async function lerRespostas(db: Executor, idDiagnostico: number): Promise<Respostas> {
  const linhas = await db.consultar<{ codigo: string; valor: unknown }>(
    `SELECT p.codigo, r.valor FROM resposta r JOIN pergunta p ON p.id_pergunta = r.id_pergunta WHERE r.id_diagnostico = ?`,
    [idDiagnostico]);
  const out: Respostas = {};
  // O mysql2 já devolve colunas JSON convertidas: uma resposta de texto chega como string JS.
  for (const l of linhas) out[l.codigo] = l.valor as Respostas[string];
  return out;
}

export async function concluir(
  db: Executor, idDiagnostico: number, idVersao: number, catalogo: Catalogo, respostas: Respostas, concluidoEm?: Date,
): Promise<Retrato> {
  const d = diagnosticar(catalogo, respostas);
  const quando = concluidoEm ?? new Date();
  const retrato: Retrato = { ...d, respostas, geradoEm: quando.toISOString() };

  const cats = await db.consultar<{ id_categoria: number; codigo: string }>(
    "SELECT id_categoria, codigo FROM categoria WHERE id_versao = ?", [idVersao]);
  const idCat = new Map(cats.map((c) => [c.codigo, c.id_categoria]));
  await db.executar("DELETE FROM resultado_categoria WHERE id_diagnostico = ?", [idDiagnostico]);
  for (const c of d.resultado.categorias) {
    if (!c.aplicavel) continue;
    await db.executar(
      "INSERT INTO resultado_categoria (id_diagnostico, id_categoria, pontuacao, verificavel_pct) VALUES (?, ?, ?, ?)",
      [idDiagnostico, idCat.get(c.codigo), c.pontuacao, c.verificavelPct]);
  }

  const orcamentoCentavos = d.orcamento.inicial === null ? null : d.orcamento.inicial * 100;
  await db.executar(
    `UPDATE diagnostico SET status = 'concluido', etapa_atual = 11, concluido_em = ?, pontuacao = ?, faixa = ?,
       nivel_risco = ?, confianca = ?, verificavel_pct = ?, orcamento_centavos = ?, resultado = ? WHERE id_diagnostico = ?`,
    [quando, d.resultado.pontuacao, d.resultado.faixa, d.resultado.nivelRisco, d.resultado.confianca,
      d.resultado.verificavelPct, orcamentoCentavos, JSON.stringify(retrato), idDiagnostico]);

  const recs = await db.consultar<{ id_recomendacao: number; codigo: string }>(
    "SELECT id_recomendacao, codigo FROM recomendacao WHERE id_versao = ?", [idVersao]);
  const idRec = new Map(recs.map((r) => [r.codigo, r.id_recomendacao]));
  // O plano parte do cenário de melhor custo-benefício; o usuário marca ou desmarca depois.
  const sugeridos = new Set(d.cenarios.find((c) => c.tipo === "custo_beneficio")?.itens.map((a) => a.rec.codigo) ?? []);
  for (const a of d.recomendacoes) {
    await db.executar(
      "INSERT INTO plano_item (id_diagnostico, id_recomendacao, selecionado, periodo) VALUES (?, ?, ?, ?)",
      [idDiagnostico, idRec.get(a.rec.codigo), sugeridos.has(a.rec.codigo), a.periodo]);
  }
  return retrato;
}
