// Rótulos e cores compartilhados pelas telas e pelos relatórios.
export const NIVEL_RISCO: Record<string, { rotulo: string; tom: Tom }> = {
  critico: { rotulo: "Risco crítico", tom: "perigo" }, alto: { rotulo: "Risco alto", tom: "laranja" },
  moderado: { rotulo: "Risco moderado", tom: "alerta" }, baixo: { rotulo: "Risco baixo", tom: "sucesso" },
};
export const PRIORIDADE: Record<string, { rotulo: string; tom: Tom }> = {
  critica: { rotulo: "Crítica", tom: "perigo" }, alta: { rotulo: "Alta", tom: "laranja" },
  media: { rotulo: "Média", tom: "alerta" }, baixa: { rotulo: "Baixa", tom: "neutro" },
};
export const SEVERIDADE = PRIORIDADE;
export const CONFIANCA: Record<string, { rotulo: string; tom: Tom }> = {
  alta: { rotulo: "Confiança alta", tom: "sucesso" }, media: { rotulo: "Confiança média", tom: "alerta" }, baixa: { rotulo: "Confiança baixa", tom: "laranja" },
};
export const DIFICULDADE: Record<string, string> = { baixa: "Baixa", media: "Média", alta: "Alta" };
export const PERIODO: Record<string, { rotulo: string; prazo: string }> = {
  imediato: { rotulo: "Imediato", prazo: "até 7 dias" }, curto: { rotulo: "Curto prazo", prazo: "até 30 dias" },
  medio: { rotulo: "Médio prazo", prazo: "30 a 90 dias" }, longo: { rotulo: "Longo prazo", prazo: "90 a 180 dias" },
};
export const STATUS_PLANO: Record<string, { rotulo: string; tom: Tom }> = {
  pendente: { rotulo: "Pendente", tom: "neutro" }, planejada: { rotulo: "Planejada", tom: "primaria" },
  em_andamento: { rotulo: "Em andamento", tom: "alerta" }, implementada: { rotulo: "Implementada", tom: "sucesso" },
  validada: { rotulo: "Validada", tom: "sucesso" },
};
export const RESULTADO_SITE: Record<string, { rotulo: string; tom: Tom }> = {
  critico: { rotulo: "Crítico", tom: "perigo" }, alto: { rotulo: "Alto", tom: "laranja" }, moderado: { rotulo: "Moderado", tom: "alerta" },
  baixo: { rotulo: "Baixo", tom: "neutro" }, informativo: { rotulo: "Informativo", tom: "primaria" }, aprovado: { rotulo: "Aprovado", tom: "sucesso" },
  nao_verificado: { rotulo: "Não verificado", tom: "neutro" },
};
export const GRUPO_SITE: Record<string, string> = {
  https: "HTTPS e certificado", cabecalhos: "Cabeçalhos de segurança", cookies: "Cookies", exposicao: "Exposição de informações",
  conteudo: "Conteúdo e CORS", dominio: "Domínio e e-mail", reputacao: "Reputação",
};
export type Tom = "perigo" | "laranja" | "alerta" | "sucesso" | "primaria" | "neutro";
export const COR_TOM: Record<Tom, string> = {
  perigo: "var(--perigo)", laranja: "var(--laranja)", alerta: "var(--alerta)", sucesso: "var(--sucesso)", primaria: "var(--primaria)", neutro: "var(--texto-3)",
};
export function corPontuacao(p: number | null | undefined): string {
  if (p === null || p === undefined) return "var(--texto-3)";
  return p <= 20 ? "var(--perigo)" : p <= 40 ? "var(--laranja)" : p <= 60 ? "var(--alerta)" : p <= 80 ? "var(--primaria)" : "var(--sucesso)";
}
