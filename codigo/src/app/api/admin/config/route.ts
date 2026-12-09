import { z } from "zod";
import { auditar } from "@/server/auditoria";
import { gravarConfig, lerConfig, PADROES, type ChaveConfig } from "@/server/config";
import { erro, ok, rota } from "@/server/http";

const corpo = z.object({ chave: z.string(), valor: z.union([z.boolean(), z.number().int()]) });

export const PUT = rota({ auth: "admin", corpo }, async ({ usuario, corpo: { chave, valor }, ip }) => {
  if (!(chave in PADROES)) return erro(422, "Configuração desconhecida.");
  const k = chave as ChaveConfig;
  if (typeof valor !== typeof PADROES[k].valor) return erro(422, "Tipo de valor inválido para esta configuração.");
  if (k === "retencao_analises_dias" && ((valor as number) < 30 || (valor as number) > 3650)) return erro(422, "O prazo deve ficar entre 30 e 3650 dias.");
  const antes = (await lerConfig())[k];
  await gravarConfig(k, valor);
  await auditar({ ator: usuario!.id, acao: "config_alterada", alvoTipo: "configuracao", detalhe: { chave: k, antes, depois: valor }, ip });
  return ok({ chave: k, valor });
});
