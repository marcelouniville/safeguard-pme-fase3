import "server-only";
import { validarCatalogo } from "@/lib/catalogo";
import type { Catalogo } from "@/lib/catalogo/tipos";
import { gravarCatalogo, lerCatalogo, type Executor } from "./catalogo-carga";
import { esquecerCatalogo, versaoVigente } from "./catalogo";
import { consultar, transacao, um, type Tx } from "./db";
import { ErroHttp } from "./http";

const comoExecutor = (tx: Tx): Executor => ({
  consultar: (sql, p = []) => tx.consultar(sql, p as never[]) as never,
  executar: (sql, p = []) => tx.executar(sql, p as never[]),
});

export async function metricas() {
  const [n] = await consultar<Record<string, number>>(`SELECT
      (SELECT COUNT(*) FROM conta WHERE demonstracao = FALSE AND ativo = TRUE) AS contas,
      (SELECT COUNT(*) FROM conta WHERE ativo = FALSE) AS inativas,
      (SELECT COUNT(*) FROM conta WHERE totp_ativo = TRUE) AS com2fa,
      (SELECT COUNT(*) FROM empresa WHERE demonstracao = FALSE) AS empresas,
      (SELECT COUNT(*) FROM diagnostico WHERE status = 'concluido') AS concluidos,
      (SELECT COUNT(*) FROM diagnostico WHERE status = 'rascunho') AS rascunhos,
      (SELECT ROUND(AVG(pontuacao)) FROM diagnostico WHERE status = 'concluido') AS media,
      (SELECT COUNT(*) FROM analise_site) AS analises,
      (SELECT COUNT(*) FROM analise_site WHERE status = 'falhou') AS falhas,
      (SELECT COUNT(*) FROM log_erro WHERE criado_em > NOW() - INTERVAL 7 DAY) AS erros7d,
      (SELECT COUNT(*) FROM mensagem_assistente WHERE papel = 'usuario') AS perguntas`);
  const faixas = await consultar<{ nivel: string; n: number }>(
    "SELECT nivel_risco AS nivel, COUNT(*) AS n FROM diagnostico WHERE status = 'concluido' GROUP BY nivel_risco");
  const porMes = await consultar<{ mes: string; n: number }>(
    `SELECT DATE_FORMAT(concluido_em, '%Y-%m') AS mes, COUNT(*) AS n FROM diagnostico
      WHERE status = 'concluido' AND concluido_em > NOW() - INTERVAL 6 MONTH GROUP BY mes ORDER BY mes`);
  return { n: Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Number(v ?? 0)])), faixas, porMes };
}

/** Detalhe de empresa para o admin: só depois de justificativa registrada na auditoria (quem chama audita). */
export async function detalheEmpresa(id: number) {
  const e = await um<{ id_empresa: number; nome: string; segmento: string; numero_colaboradores: number; criada_em: Date; email: string }>(
    `SELECT e.id_empresa, e.nome, e.segmento, e.numero_colaboradores, e.criada_em, c.email
       FROM empresa e JOIN conta c ON c.id_conta = e.id_conta WHERE e.id_empresa = ?`, [id]);
  if (!e) throw new ErroHttp(404, "Empresa não encontrada.");
  const diagnosticos = await consultar<{ id_diagnostico: number; status: string; pontuacao: number | null; nivel_risco: string | null; concluido_em: Date | null }>(
    "SELECT id_diagnostico, status, pontuacao, nivel_risco, concluido_em FROM diagnostico WHERE id_empresa = ? ORDER BY id_diagnostico DESC", [id]);
  return { ...e, diagnosticos };
}

// ---------- Versões das regras ----------

export async function criarRascunho(): Promise<number> {
  if (await um("SELECT 1 FROM versao_regras WHERE status = 'rascunho'")) throw new ErroHttp(409, "Já existe uma versão em rascunho. Publique ou descarte antes de criar outra.");
  const vigente = await versaoVigente();
  return transacao(async (tx) => {
    const db = comoExecutor(tx);
    const base = await lerCatalogo(db, vigente.id);
    const [{ prox }] = await tx.consultar<{ prox: number }>("SELECT COALESCE(MAX(numero), 0) + 1 AS prox FROM versao_regras");
    const v = await tx.executar("INSERT INTO versao_regras (numero, descricao) VALUES (?, ?)",
      [prox, `Rascunho criado a partir da versão ${vigente.numero}.`]);
    await gravarCatalogo(db, v.insertId, base);
    return v.insertId;
  });
}

async function exigirRascunho(id: number) {
  const v = await um<{ status: string }>("SELECT status FROM versao_regras WHERE id_versao = ?", [id]);
  if (!v) throw new ErroHttp(404, "Versão não encontrada.");
  if (v.status !== "rascunho") throw new ErroHttp(409, "Só versões em rascunho podem ser alteradas.");
}

export interface Ajustes {
  descricao?: string;
  categorias?: { codigo: string; peso: number }[];
  perguntas?: { codigo: string; peso: number }[];
  recomendacoes?: { codigo: string; prioridadeBase: "critica" | "alta" | "media" | "baixa"; inicialMin: number; inicialMax: number }[];
}

export async function ajustarRascunho(id: number, a: Ajustes): Promise<string[]> {
  await exigirRascunho(id);
  return transacao(async (tx) => {
    if (a.descricao) await tx.executar("UPDATE versao_regras SET descricao = ? WHERE id_versao = ?", [a.descricao, id]);
    for (const c of a.categorias ?? []) await tx.executar("UPDATE categoria SET peso = ? WHERE id_versao = ? AND codigo = ?", [c.peso, id, c.codigo]);
    for (const p of a.perguntas ?? []) await tx.executar("UPDATE pergunta SET peso = ? WHERE id_versao = ? AND codigo = ?", [p.peso, id, p.codigo]);
    for (const r of a.recomendacoes ?? []) {
      if (r.inicialMax < r.inicialMin) throw new ErroHttp(422, `Faixa de custo inválida em ${r.codigo}: o máximo é menor que o mínimo.`);
      await tx.executar(
        `UPDATE recomendacao SET prioridade_base = ?,
           custo = JSON_SET(custo, '$.inicial.base.min', ?, '$.inicial.base.max', ?) WHERE id_versao = ? AND codigo = ?`,
        [r.prioridadeBase, r.inicialMin, r.inicialMax, id, r.codigo]);
    }
    const erros = validarCatalogo(await lerCatalogo(comoExecutor(tx), id));
    if (erros.length) throw Object.assign(new ErroHttp(422, `Ajuste rejeitado: ${erros[0]}`), { campos: { catalogo: erros.slice(0, 5).join(" | ") } });
    esquecerCatalogo(id);
    return erros;
  });
}

export async function publicar(id: number): Promise<number> {
  await exigirRascunho(id);
  return transacao(async (tx) => {
    const cat: Catalogo = await lerCatalogo(comoExecutor(tx), id);
    const erros = validarCatalogo(cat);
    if (erros.length) throw new ErroHttp(422, `A versão tem inconsistências: ${erros[0]}`);
    await tx.executar("UPDATE versao_regras SET status = 'arquivada' WHERE status = 'publicada'");
    await tx.executar("UPDATE versao_regras SET status = 'publicada', publicada_em = NOW() WHERE id_versao = ?", [id]);
    esquecerCatalogo(id);
    const [{ numero }] = await tx.consultar<{ numero: number }>("SELECT numero FROM versao_regras WHERE id_versao = ?", [id]);
    return numero;
  });
}

export async function descartar(id: number): Promise<void> {
  await exigirRascunho(id);
  await transacao(async (tx) => {
    await tx.executar("DELETE o FROM opcao o JOIN pergunta p ON p.id_pergunta = o.id_pergunta WHERE p.id_versao = ?", [id]);
    await tx.executar("DELETE FROM pergunta WHERE id_versao = ?", [id]);
    await tx.executar("DELETE FROM recomendacao WHERE id_versao = ?", [id]);
    await tx.executar("DELETE FROM categoria WHERE id_versao = ?", [id]);
    await tx.executar("DELETE FROM versao_regras WHERE id_versao = ?", [id]);
  });
  esquecerCatalogo(id);
}
