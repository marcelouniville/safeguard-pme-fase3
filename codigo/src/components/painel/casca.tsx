"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Building2, ChevronDown, LogOut, Menu, Plus } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import { BarraLateral } from "./barra-lateral";
import { AlternarTema } from "@/components/tema";
import { api } from "@/lib/utils";

interface Props {
  usuario: { nome: string; email: string; papel: string; demonstracao: boolean };
  empresas: { id: number; nome: string; demonstracao: boolean }[];
  empresaAtual: number | null;
  children: ReactNode;
}

export function CascaPainel({ usuario, empresas, empresaAtual, children }: Props) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const atual = empresas.find((e) => e.id === empresaAtual);

  async function selecionar(id: number) {
    await api("/api/empresas/selecionar", "POST", { id });
    router.refresh();
  }
  async function sair() {
    await api("/api/auth/sair", "POST");
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen">
      <BarraLateral admin={usuario.papel === "admin"} aberta={menu} fechar={() => setMenu(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-borda bg-fundo/80 px-4 backdrop-blur-xl md:px-8">
          <button className="grid size-9 place-items-center rounded-xl text-texto-2 hover:bg-cartao-2 lg:hidden" onClick={() => setMenu(true)} aria-label="Abrir menu">
            <Menu className="size-5" />
          </button>
          <Popover.Root>
            <Popover.Trigger className="flex max-w-[60vw] items-center gap-2 rounded-xl border border-borda bg-cartao px-3 py-1.5 text-sm transition hover:border-borda-forte">
              <Building2 className="size-4 text-texto-3" />
              <span className="truncate">{atual ? atual.nome : "Nenhuma empresa"}</span>
              <ChevronDown className="size-4 text-texto-3" />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content align="start" sideOffset={8} className="z-50 w-72 rounded-2xl border border-borda bg-cartao p-2 shadow-cartao">
                <p className="px-3 pb-2 pt-1 text-xs font-medium uppercase tracking-wide text-texto-3">Empresas</p>
                {empresas.map((e) => (
                  <Popover.Close key={e.id} onClick={() => selecionar(e.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-cartao-2 ${e.id === empresaAtual ? "text-primaria" : ""}`}>
                    <span className="truncate">{e.nome}</span>
                    {e.demonstracao && <span className="text-[10px] font-semibold uppercase text-alerta">demo</span>}
                  </Popover.Close>
                ))}
                <Popover.Close onClick={() => router.push("/painel/configuracoes#empresas")}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-texto-2 hover:bg-cartao-2">
                  <Plus className="size-4" /> Cadastrar empresa
                </Popover.Close>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <div className="ml-auto flex items-center gap-1">
            <AlternarTema />
            <Popover.Root>
              <Popover.Trigger className="ml-1 grid size-9 place-items-center rounded-full bg-gradient-to-br from-primaria to-ciano text-sm font-semibold text-white" aria-label="Menu da conta">
                {usuario.nome.trim().charAt(0).toUpperCase()}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content align="end" sideOffset={8} className="z-50 w-64 rounded-2xl border border-borda bg-cartao p-2 shadow-cartao">
                  <div className="px-3 py-2"><p className="truncate text-sm font-medium">{usuario.nome}</p><p className="truncate text-xs text-texto-3">{usuario.email}</p></div>
                  <Popover.Close onClick={sair} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-texto-2 hover:bg-cartao-2">
                    <LogOut className="size-4" /> Sair
                  </Popover.Close>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>
        </header>
        {usuario.demonstracao && (
          <div className="border-b border-alerta/30 bg-alerta-suave px-4 py-2 text-center text-xs text-alerta md:px-8">
            Você está na conta de demonstração. Empresa e respostas são fictícias e servem só para mostrar a plataforma.
          </div>
        )}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
