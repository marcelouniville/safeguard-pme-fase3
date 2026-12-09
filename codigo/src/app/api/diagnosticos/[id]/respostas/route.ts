import { z } from "zod";
import { respostasDoDiagnostico, salvarRespostas } from "@/server/diagnosticos";
import { idDaRota, ok, rota } from "@/server/http";

export const GET = rota({}, async ({ req, usuario }) => {
  const { linha, respostas } = await respostasDoDiagnostico(idDaRota(req, 1), usuario!.id);
  return ok({ status: linha.status, etapa: linha.etapa_atual, respostas });
});

const valor = z.union([z.array(z.string().max(40)).max(20), z.string().max(150), z.number(), z.null()]);

export const PUT = rota(
  { corpo: z.object({ etapa: z.number().int().min(1).max(10), respostas: z.record(z.string().max(40), valor) }),
    limite: { chave: "respostas", maximo: 600, janelaMs: 60 * 60_000 } },
  async ({ req, usuario, corpo }) => {
    await salvarRespostas(idDaRota(req, 1), usuario!.id, corpo.respostas, corpo.etapa);
    return ok({ salvo: true, em: new Date().toISOString() });
  },
);
