import { z } from "zod";
import { montarContexto, responder } from "@/server/assistente";
import { consultar, executar } from "@/server/db";
import { ok, rota } from "@/server/http";

export const runtime = "nodejs";

export const GET = rota({}, async ({ usuario }) => {
  const msgs = await consultar<{ papel: string; conteudo: string; fonte: string | null; criada_em: Date }>(
    "SELECT papel, conteudo, fonte, criada_em FROM mensagem_assistente WHERE id_conta = ? ORDER BY id_mensagem DESC LIMIT 40", [usuario!.id]);
  return ok({ mensagens: msgs.reverse() });
});

export const POST = rota(
  { corpo: z.object({ pergunta: z.string().trim().min(2, "Escreva a pergunta.").max(1000, "Pergunta muito longa (máx. 1000 caracteres).") }),
    limite: { chave: "assistente", maximo: 30, janelaMs: 60 * 60_000 } },
  async ({ usuario, corpo }) => {
    const id = usuario!.id;
    const historico = (await consultar<{ papel: string; conteudo: string }>(
      "SELECT papel, conteudo FROM mensagem_assistente WHERE id_conta = ? ORDER BY id_mensagem DESC LIMIT 8", [id])).reverse();
    const ctx = await montarContexto(id);
    const r = await responder(corpo.pergunta, ctx, historico);
    await executar("INSERT INTO mensagem_assistente (id_conta, papel, conteudo) VALUES (?, 'usuario', ?)", [id, corpo.pergunta]);
    await executar("INSERT INTO mensagem_assistente (id_conta, papel, conteudo, fonte) VALUES (?, 'assistente', ?, ?)", [id, r.texto, r.fonte]);
    return ok(r);
  },
);

export const DELETE = rota({}, async ({ usuario }) => {
  await executar("DELETE FROM mensagem_assistente WHERE id_conta = ?", [usuario!.id]);
  return ok({ limpo: true });
});
