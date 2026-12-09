import Link from "next/link";
import { AlertTriangle, Inbox, Loader2, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { COR_TOM, type Tom } from "@/lib/rotulos";

type Variante = "primaria" | "secundaria" | "fantasma" | "perigo";
const VARIANTES: Record<Variante, string> = {
  primaria: "bg-primaria text-white hover:bg-primaria-forte shadow-[0_8px_24px_-10px_var(--primaria)]",
  secundaria: "bg-cartao-2 text-texto border border-borda hover:border-borda-forte",
  fantasma: "text-texto-2 hover:text-texto hover:bg-cartao-2",
  perigo: "bg-perigo text-white hover:opacity-90",
};
const base = "inline-flex items-center justify-center gap-2 rounded-xl px-4 h-10 text-sm font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";

export function Botao({ variante = "primaria", carregando, className, children, ...p }: ComponentProps<"button"> & { variante?: Variante; carregando?: boolean }) {
  return (
    <button {...p} className={cn(base, VARIANTES[variante], className)} disabled={carregando || p.disabled} aria-busy={carregando || undefined}>
      {carregando && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function BotaoLink({ variante = "primaria", className, ...p }: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={cn(base, VARIANTES[variante], className)} {...p} />;
}

export function Cartao({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-borda bg-cartao shadow-cartao", className)} {...p} />;
}

export function TituloCartao({ icone: Icone, titulo, descricao, acao }: { icone?: LucideIcon; titulo: string; descricao?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 p-5 pb-0">
      <div className="flex items-start gap-3">
        {Icone && <span className="mt-0.5 grid size-8 place-items-center rounded-lg bg-primaria-suave text-primaria"><Icone className="size-4" /></span>}
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{titulo}</h2>
          {descricao && <p className="mt-0.5 text-sm text-texto-2">{descricao}</p>}
        </div>
      </div>
      {acao}
    </div>
  );
}

export function Selo({ tom = "neutro", children, className }: { tom?: Tom; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", className)}
      style={{ color: COR_TOM[tom], background: `color-mix(in srgb, ${COR_TOM[tom]} 13%, transparent)` }}>
      <span className="size-1.5 rounded-full" style={{ background: COR_TOM[tom] }} aria-hidden />
      {children}
    </span>
  );
}

export function SeloDemonstracao() {
  return <span className="rounded-md border border-dashed border-alerta/60 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-alerta">Dados de demonstração</span>;
}

export function Barra({ valor, cor, className, rotulo }: { valor: number; cor?: string; className?: string; rotulo?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-fundo-2", className)} role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100} aria-label={rotulo}>
      <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${Math.max(0, Math.min(100, valor))}%`, background: cor ?? "var(--primaria)" }} />
    </div>
  );
}

export function EstadoVazio({ icone: Icone = Inbox, titulo, descricao, acao }: { icone?: LucideIcon; titulo: string; descricao?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-borda px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-primaria-suave text-primaria"><Icone className="size-6" /></span>
      <h3 className="text-base font-semibold">{titulo}</h3>
      {descricao && <p className="max-w-md text-sm text-texto-2">{descricao}</p>}
      {acao}
    </div>
  );
}

export function Aviso({ tom = "alerta", titulo, children, icone: Icone = AlertTriangle }: { tom?: Tom; titulo?: string; children: ReactNode; icone?: LucideIcon }) {
  return (
    <div className="flex gap-3 rounded-xl border p-4 text-sm" role={tom === "perigo" ? "alert" : "status"}
      style={{ borderColor: `color-mix(in srgb, ${COR_TOM[tom]} 35%, transparent)`, background: `color-mix(in srgb, ${COR_TOM[tom]} 8%, transparent)` }}>
      <Icone className="mt-0.5 size-4 shrink-0" style={{ color: COR_TOM[tom] }} />
      <div className="text-texto-2">{titulo && <p className="mb-0.5 font-semibold text-texto">{titulo}</p>}{children}</div>
    </div>
  );
}

export function Esqueleto({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-cartao-2", className)} />;
}

export function CabecalhoPagina({ titulo, descricao, acoes, extra }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-3"><h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>{extra}</div>
        {descricao && <p className="mt-1 max-w-2xl text-sm text-texto-2">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

export function Metrica({ rotulo, valor, detalhe, cor, icone: Icone }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; cor?: string; icone?: LucideIcon }) {
  return (
    <Cartao className="p-5">
      <div className="flex items-center justify-between text-sm text-texto-2">{rotulo}{Icone && <Icone className="size-4 text-texto-3" />}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight" style={{ color: cor }}>{valor}</div>
      {detalhe && <div className="mt-1 text-xs text-texto-3">{detalhe}</div>}
    </Cartao>
  );
}

export function Carregando({ texto = "Carregando..." }: { texto?: string }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-sm text-texto-2"><Loader2 className="size-4 animate-spin" />{texto}</div>;
}

export function Campo({ rotulo, erro, ajuda, children, id }: { rotulo: string; erro?: string; ajuda?: ReactNode; children: ReactNode; id: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">{rotulo}</label>
      {children}
      {erro ? <p className="text-xs text-perigo" role="alert">{erro}</p> : ajuda ? <p className="text-xs text-texto-3">{ajuda}</p> : null}
    </div>
  );
}

export const classeEntrada = "h-10 w-full rounded-xl border border-borda bg-fundo-2 px-3 text-sm text-texto placeholder:text-texto-3 outline-none transition focus:border-primaria focus:ring-2 focus:ring-primaria-suave aria-[invalid=true]:border-perigo";
