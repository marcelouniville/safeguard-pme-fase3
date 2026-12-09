"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import {
  Bot, ChevronsLeft, ChevronsRight, FileText, Globe2, LayoutDashboard, ListChecks, Settings, ShieldCheck, ShieldHalf, TrendingUp, Wallet, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";

const ITENS = [
  { href: "/painel", rotulo: "Visão geral", icone: LayoutDashboard, exato: true },
  { href: "/painel/diagnosticos", rotulo: "Diagnóstico empresarial", icone: ShieldCheck },
  { href: "/painel/sites", rotulo: "Análise de websites", icone: Globe2 },
  { href: "/painel/investimento", rotulo: "Plano de investimento", icone: Wallet },
  { href: "/painel/plano", rotulo: "Plano de ação", icone: ListChecks },
  { href: "/painel/evolucao", rotulo: "Evolução de segurança", icone: TrendingUp },
  { href: "/painel/relatorios", rotulo: "Meus relatórios", icone: FileText },
  { href: "/painel/assistente", rotulo: "Assistente inteligente", icone: Bot },
  { href: "/painel/configuracoes", rotulo: "Configurações", icone: Settings },
];

// Preferência do menu no localStorage, lida sem setState em efeito.
const ouvintesMenu = new Set<() => void>();
const assinarMenu = (f: () => void) => { ouvintesMenu.add(f); return () => { ouvintesMenu.delete(f); }; };
const menuRecolhido = () => { try { return localStorage.getItem("sg-menu") === "recolhido"; } catch { return false; } };

export function BarraLateral({ admin, aberta, fechar }: { admin: boolean; aberta: boolean; fechar: () => void }) {
  const caminho = usePathname();
  const recolhida = useSyncExternalStore(assinarMenu, menuRecolhido, () => false);
  useEffect(() => { fechar(); }, [caminho]); // eslint-disable-line react-hooks/exhaustive-deps
  const alternar = () => {
    try { localStorage.setItem("sg-menu", recolhida ? "aberto" : "recolhido"); } catch {}
    ouvintesMenu.forEach((f) => f());
  };
  const itens = admin ? [...ITENS, { href: "/admin", rotulo: "Administração", icone: ShieldHalf }] : ITENS;

  return (
    <>
      <div className={cn("fixed inset-0 z-30 bg-black/50 backdrop-blur-sm transition lg:hidden", aberta ? "opacity-100" : "pointer-events-none opacity-0")} onClick={fechar} aria-hidden />
      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-borda bg-fundo-2 transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
        aberta ? "translate-x-0" : "-translate-x-full", recolhida ? "w-[72px]" : "w-64",
      )} aria-label="Menu principal">
        <div className={cn("flex h-16 items-center border-b border-borda px-4", recolhida ? "justify-center" : "justify-between")}>
          <Logo href="/painel" compacto={recolhida} />
          <button className="grid size-8 place-items-center rounded-lg text-texto-2 lg:hidden" onClick={fechar} aria-label="Fechar menu"><X className="size-4" /></button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {itens.map((i) => {
            const ativo = i.exato ? caminho === i.href : caminho === i.href || caminho.startsWith(i.href + "/");
            return (
              <Link key={i.href} href={i.href} title={recolhida ? i.rotulo : undefined} aria-current={ativo ? "page" : undefined}
                className={cn("group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                  recolhida && "justify-center px-0",
                  ativo ? "bg-primaria-suave font-medium text-primaria" : "text-texto-2 hover:bg-cartao-2 hover:text-texto")}>
                <i.icone className="size-[18px] shrink-0" />
                {!recolhida && <span className="truncate">{i.rotulo}</span>}
              </Link>
            );
          })}
        </nav>
        <button onClick={alternar} className="m-3 hidden items-center gap-2 rounded-xl px-3 py-2 text-sm text-texto-3 transition hover:bg-cartao-2 hover:text-texto lg:flex"
          aria-label={recolhida ? "Expandir menu" : "Recolher menu"}>
          {recolhida ? <ChevronsRight className="mx-auto size-4" /> : <><ChevronsLeft className="size-4" />Recolher menu</>}
        </button>
      </aside>
    </>
  );
}
