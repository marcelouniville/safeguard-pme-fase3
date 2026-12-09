import "server-only";
import { consultar, executar } from "./db";

/** Funcionalidades e parâmetros ajustáveis pelo administrador (tabela configuracao). */
export const PADROES = {
  cadastro_aberto: { valor: true as boolean, descricao: "Permite criar novas contas pela página de cadastro." },
  analise_sites: { valor: true as boolean, descricao: "Habilita o analisador de websites." },
  assistente_ia: { valor: true as boolean, descricao: "Usa a API do Claude no assistente quando houver chave configurada. Desligado, responde só por regras." },
  retencao_analises_dias: { valor: (Number(process.env.RETENCAO_ANALISES_DIAS) || 365) as number, descricao: "Prazo, em dias, para guardar análises de site antes da limpeza de retenção." },
};
export type ChaveConfig = keyof typeof PADROES;
export type Config = { [K in ChaveConfig]: (typeof PADROES)[K]["valor"] };

export async function lerConfig(): Promise<Config> {
  const linhas = await consultar<{ chave: string; valor: unknown }>("SELECT chave, valor FROM configuracao");
  const c = Object.fromEntries(Object.entries(PADROES).map(([k, v]) => [k, v.valor])) as Config;
  for (const l of linhas) {
    if (!(l.chave in PADROES)) continue;
    const v = typeof l.valor === "string" ? JSON.parse(l.valor) : l.valor;
    if (typeof v === typeof PADROES[l.chave as ChaveConfig].valor) (c as Record<string, unknown>)[l.chave] = v;
  }
  return c;
}

export async function gravarConfig(chave: ChaveConfig, valor: boolean | number): Promise<void> {
  await executar(
    "INSERT INTO configuracao (chave, valor, descricao) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)",
    [chave, JSON.stringify(valor), PADROES[chave].descricao]);
}
