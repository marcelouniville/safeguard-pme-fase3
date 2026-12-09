import "server-only";
import type { Respostas } from "@/lib/catalogo";
import { pendencias, respostasEfetivas, validarResposta } from "@/lib/motor";
import { catalogoDaVersao, versaoVigente } from "./catalogo";
import { concluir, lerRespostas, type Retrato } from "./conclusao";
import { consultar, executar, json, transacao, um, type Tx } from "./db";
import { empresaDaConta } from "./empresas";
import { ErroHttp } from "./http";

export interface DiagnosticoLinha {
  id_diagnostico: number;
  id_empresa: number;
  id_versao: number;
  id_origem: number | null;
  status: "rascunho" | "concluido";
  etapa_atual: number;
  iniciado_em: Date;
  atualizado_em: Date;
  concluido_em: Date | null;
  pontuacao: number | null;
  faixa: string | null;
  nivel_risco: string | null;
  confianca: string | null;
  verificavel_pct: number | null;
  criticos: number | null;
  empresa: string;
  demonstracao: number;
}

const SELECT = `SELECT d.id_diagnostico, d.id_empresa, d.id_versao, d.id_origem, d.status, d.etapa_atual, d.iniciado_em,
  d.atualizado_em, d.concluido_em, d.pontuacao, d.faixa, d.nivel_risco, d.confianca, d.verificavel_pct,
  CAST(JSON_EXTRACT(d.resultado, '$.resultado.criticos') AS UNSIGNED) AS criticos, e.nome AS empresa, e.demonstracao FROM diagnostico d JOIN empresa e ON e.id_empresa = d.id_empresa`;

export async function diagnosticoDaConta(id: number, idConta: number): Promise<DiagnosticoLinha> {
  const d = await um<DiagnosticoLinha>(`${SELECT} WHERE d.id_diagnostico = ? AND e.id_conta = ?`, [id, idConta]);
  if (!d) throw new ErroHttp(404, "Diagnóstico não encontrado.");
  return d;
}

export function diagnosticosDaEmpresa(idEmpresa: number, idConta: number): Promise<DiagnosticoLinha[]> {
  return consultar<DiagnosticoLinha>(`${SELECT} WHERE d.id_empresa = ? AND e.id_conta = ? ORDER BY d.iniciado_em DESC`, [idEmpresa, idConta]);
}

export async function retratoDe(id: number, idConta: number): Promise<{ linha: DiagnosticoLinha; retrato: Retrato }> {
  const linha = await diagnosticoDaConta(id, idConta);
  if (linha.status !== "concluido") throw new ErroHttp(409, "O diagnóstico ainda não foi concluído.");
  const r = await um<{ resultado: unknown }>("SELECT resultado FROM diagnostico WHERE id_diagnostico = ?", [id]);
  return { linha, retrato: json<Retrato>(r!.resultado) };
}

export async function ultimoConcluido(idEmpresa: number, idConta: number) {
  const lista = await diagnosticosDaEmpresa(idEmpresa, idConta);
  const ultimo = lista.find((d) => d.status === "concluido");
  return ultimo ? retratoDe(ultimo.id_diagnostico, idConta) : null;
}

async function idsPergunta(tx: Pick<Tx, "consultar">, idVersao: number) {
  const linhas = await tx.consultar<{ id_pergunta: number; codigo: string }>(
    "SELECT id_pergunta, codigo FROM pergunta WHERE id_versao = ?", [idVersao]);
  return new Map(linhas.map((l) => [l.codigo, l.id_pergunta]));
}

/** Cria (ou retoma) o rascunho da empresa. Com reaproveitar, parte das respostas do último concluído. */
export async function iniciarDiagnostico(idEmpresa: number, idConta: number, reaproveitar: boolean): Promise<number> {
  const empresa = await empresaDaConta(idEmpresa, idConta);
  const aberto = await um<{ id_diagnostico: number }>(
    "SELECT id_diagnostico FROM diagnostico WHERE id_empresa = ? AND status = 'rascunho'", [idEmpresa]);
  if (aberto) return aberto.id_diagnostico;

  const versao = await versaoVigente();
  const catalogo = await catalogoDaVersao(versao.id);
  const anterior = reaproveitar ? await um<{ id_diagnostico: number }>(
    "SELECT id_diagnostico FROM diagnostico WHERE id_empresa = ? AND status = 'concluido' ORDER BY concluido_em DESC LIMIT 1",
    [idEmpresa]) : null;

  return transacao(async (tx) => {
    const r = await tx.executar("INSERT INTO diagnostico (id_empresa, id_versao, id_origem) VALUES (?, ?, ?)",
      [idEmpresa, versao.id, anterior?.id_diagnostico ?? null]);
    const ids = await idsPergunta(tx, versao.id);
    let respostas: Respostas = { empresa_nome: empresa.nome };
    if (anterior) {
      // As regras podem ter mudado: só entram respostas que ainda são válidas na versão vigente.
      const antigas = await lerRespostas(tx, anterior.id_diagnostico);
      for (const [codigo, valor] of Object.entries(antigas)) {
        const p = catalogo.perguntas.find((x) => x.codigo === codigo);
        const v = p && validarResposta(p, valor);
        if (v && v.ok) respostas[codigo] = v.valor;
      }
      respostas = respostasEfetivas(catalogo, respostas);
    }
    for (const [codigo, valor] of Object.entries(respostas)) {
      const id = ids.get(codigo);
      if (id) await tx.executar("INSERT INTO resposta (id_diagnostico, id_pergunta, valor) VALUES (?, ?, ?)", [r.insertId, id, JSON.stringify(valor)]);
    }
    return r.insertId;
  });
}

export async function respostasDoDiagnostico(id: number, idConta: number) {
  const linha = await diagnosticoDaConta(id, idConta);
  const respostas = await lerRespostas({ consultar: (s, p) => consultar(s, p as never[]), executar: (s, p) => executar(s, p as never[]) }, id);
  return { linha, respostas, catalogo: await catalogoDaVersao(linha.id_versao) };
}

/** Salvamento automático de uma etapa: valida, grava e apaga respostas de perguntas que sumiram. */
export async function salvarRespostas(id: number, idConta: number, novas: Record<string, unknown>, etapa: number) {
  const linha = await diagnosticoDaConta(id, idConta);
  if (linha.status !== "rascunho") throw new ErroHttp(409, "O diagnóstico está concluído e não aceita alterações.");
  const catalogo = await catalogoDaVersao(linha.id_versao);
  const erros: Record<string, string> = {};
  const validas: Respostas = {};
  for (const [codigo, valor] of Object.entries(novas)) {
    const p = catalogo.perguntas.find((x) => x.codigo === codigo);
    if (!p) { erros[codigo] = "Pergunta inexistente."; continue; }
    if (valor === null) continue; // null = limpar a resposta
    const v = validarResposta(p, valor);
    if (v.ok) validas[codigo] = v.valor;
    else erros[codigo] = v.erro;
  }
  if (Object.keys(erros).length) throw Object.assign(new ErroHttp(422, Object.values(erros)[0]), { campos: erros });

  await transacao(async (tx) => {
    const ids = await idsPergunta(tx, linha.id_versao);
    const atuais = await lerRespostas(tx, id);
    const juntas: Respostas = { ...atuais };
    for (const [codigo, valor] of Object.entries(novas)) {
      if (valor === null) delete juntas[codigo];
      else if (validas[codigo] !== undefined) juntas[codigo] = validas[codigo];
    }
    const efetivas = respostasEfetivas(catalogo, juntas);
    for (const codigo of Object.keys(atuais)) {
      if (efetivas[codigo] === undefined) {
        await tx.executar("DELETE FROM resposta WHERE id_diagnostico = ? AND id_pergunta = ?", [id, ids.get(codigo)!]);
      }
    }
    for (const [codigo, valor] of Object.entries(efetivas)) {
      if (JSON.stringify(atuais[codigo]) === JSON.stringify(valor)) continue;
      await tx.executar(
        "INSERT INTO resposta (id_diagnostico, id_pergunta, valor) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)",
        [id, ids.get(codigo)!, JSON.stringify(valor)]);
    }
    await tx.executar("UPDATE diagnostico SET etapa_atual = GREATEST(etapa_atual, ?) WHERE id_diagnostico = ?", [Math.min(10, Math.max(1, etapa)), id]);
  });
}

export async function concluirDiagnostico(id: number, idConta: number): Promise<Retrato> {
  const linha = await diagnosticoDaConta(id, idConta);
  if (linha.status !== "rascunho") throw new ErroHttp(409, "Este diagnóstico já foi concluído.");
  const catalogo = await catalogoDaVersao(linha.id_versao);
  return transacao(async (tx) => {
    // Trava a linha para que duas conclusões simultâneas não gravem dois resultados.
    await tx.consultar("SELECT id_diagnostico FROM diagnostico WHERE id_diagnostico = ? FOR UPDATE", [id]);
    const respostas = await lerRespostas(tx, id);
    const faltam = pendencias(catalogo, respostas);
    if (faltam.length) {
      throw new ErroHttp(422, `Ainda faltam ${faltam.length} ${faltam.length === 1 ? "resposta obrigatória" : "respostas obrigatórias"} (etapa ${faltam[0].etapa}).`);
    }
    const retrato = await concluir(tx, id, linha.id_versao, catalogo, respostas);
    await tx.executar("UPDATE empresa SET numero_colaboradores = ? WHERE id_empresa = ?", [retrato.porte.colaboradores, linha.id_empresa]);
    return retrato;
  });
}
