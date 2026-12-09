import "server-only";
import { executar } from "./db";

export async function auditar(e: {
  ator: number | null; acao: string; alvoTipo?: string; alvoId?: number; justificativa?: string;
  detalhe?: Record<string, unknown>; ip?: string | null;
}): Promise<void> {
  await executar(
    "INSERT INTO auditoria (id_conta_ator, acao, alvo_tipo, alvo_id, justificativa, detalhe, ip) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [e.ator, e.acao, e.alvoTipo ?? null, e.alvoId ?? null, e.justificativa ?? null,
      e.detalhe ? JSON.stringify(e.detalhe) : null, e.ip ?? null],
  ).catch((err) => console.error("Falha ao auditar", e.acao, err));
}

/** Registra erro sem dados sensíveis (sem corpo de requisição, senha ou token). */
export async function registrarErro(origem: string, erro: unknown): Promise<void> {
  const msg = erro instanceof Error ? erro.message : String(erro);
  const pilha = erro instanceof Error ? (erro.stack ?? "").split("\n").slice(0, 8).join("\n") : null;
  console.error(`[${origem}]`, msg);
  await executar("INSERT INTO log_erro (origem, mensagem, detalhe) VALUES (?, ?, ?)", [origem.slice(0, 60), msg.slice(0, 500), pilha])
    .catch(() => {});
}
