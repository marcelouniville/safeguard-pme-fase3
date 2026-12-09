import { z } from "zod";
import { ajustarRascunho, descartar } from "@/server/admin";
import { auditar } from "@/server/auditoria";
import { idDaRota, ok, rota } from "@/server/http";

const peso = z.number().min(0, "Peso não pode ser negativo.").max(10, "Peso máximo é 10.");
const reais = z.number().int().min(0).max(1_000_000);
const corpo = z.object({
  descricao: z.string().trim().min(5).max(300).optional(),
  categorias: z.array(z.object({ codigo: z.string().regex(/^[a-z0-9_]+$/), peso })).max(50).optional(),
  perguntas: z.array(z.object({ codigo: z.string().regex(/^[a-z0-9_]+$/), peso })).max(300).optional(),
  recomendacoes: z.array(z.object({
    codigo: z.string().regex(/^[a-z0-9_]+$/), prioridadeBase: z.enum(["critica", "alta", "media", "baixa"]), inicialMin: reais, inicialMax: reais,
  })).max(200).optional(),
});

export const PATCH = rota({ auth: "admin", corpo, tamanhoMax: 200_000 }, async ({ req, usuario, corpo, ip }) => {
  const id = idDaRota(req);
  await ajustarRascunho(id, corpo);
  await auditar({ ator: usuario!.id, acao: "regras_ajustadas", alvoTipo: "versao_regras", alvoId: id, ip,
    detalhe: { categorias: corpo.categorias?.length ?? 0, perguntas: corpo.perguntas?.length ?? 0, recomendacoes: corpo.recomendacoes?.length ?? 0 } });
  return ok({ salvo: true });
});

export const DELETE = rota({ auth: "admin" }, async ({ req, usuario, ip }) => {
  const id = idDaRota(req);
  await descartar(id);
  await auditar({ ator: usuario!.id, acao: "regras_rascunho_descartado", alvoTipo: "versao_regras", alvoId: id, ip });
  return ok({ descartado: true });
});
