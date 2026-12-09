import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
export const faixaReais = (f: { min: number; max: number }) =>
  f.max === 0 ? "Sem custo" : f.min === f.max ? reais(f.min) : `${reais(f.min)} a ${reais(f.max)}`;
export const dataBr = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "-";
export const dataHoraBr = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

/** Chamada JSON às rotas internas; devolve { ok, dados, erro, campos }. */
export async function api<T = unknown>(url: string, metodo = "GET", corpo?: unknown): Promise<{ ok: boolean; status: number; dados: T; erro?: string; campos?: Record<string, string> }> {
  try {
    const r = await fetch(url, {
      method: metodo, headers: corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined, credentials: "same-origin",
    });
    const dados = (await r.json().catch(() => ({}))) as T & { erro?: string; campos?: Record<string, string> };
    return { ok: r.ok, status: r.status, dados, erro: r.ok ? undefined : dados.erro ?? "Erro inesperado.", campos: dados.campos };
  } catch {
    return { ok: false, status: 0, dados: {} as T, erro: "Sem conexão com o servidor. Verifique a internet e tente de novo." };
  }
}
