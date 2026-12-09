"use client";
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

// O tema vive na classe do <html> (aplicada antes da hidratação pelo script do layout).
const ouvintes = new Set<() => void>();
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
const temaClaro = () => document.documentElement.classList.contains("claro");

export function AlternarTema({ className }: { className?: string }) {
  const claro = useSyncExternalStore(assinar, temaClaro, () => false);
  const trocar = () => {
    const novo = !claro;
    document.documentElement.classList.toggle("claro", novo);
    try { localStorage.setItem("sg-tema", novo ? "claro" : "escuro"); } catch {}
    ouvintes.forEach((f) => f());
  };
  return (
    <button onClick={trocar} className={`grid size-9 place-items-center rounded-xl text-texto-2 transition hover:bg-cartao-2 hover:text-texto ${className ?? ""}`}
      aria-label={claro ? "Usar tema escuro" : "Usar tema claro"} title={claro ? "Tema escuro" : "Tema claro"}>
      {claro ? <Moon className="size-4" /> : <Sun className="size-4" />}
    </button>
  );
}
