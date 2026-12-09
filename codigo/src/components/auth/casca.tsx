import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { AlternarTema } from "@/components/tema";

export function CascaAuth({ titulo, descricao, children, rodape }: { titulo: string; descricao?: string; children: ReactNode; rodape?: ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center px-5 py-12">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-96 brilho-primario" aria-hidden />
      <div className="absolute left-5 top-5"><Logo /></div>
      <div className="absolute right-5 top-5"><AlternarTema /></div>
      <div className="relative w-full max-w-md">
        <div className="rounded-2xl border border-borda bg-cartao p-8 shadow-cartao">
          <h1 className="text-xl font-semibold tracking-tight">{titulo}</h1>
          {descricao && <p className="mt-1 text-sm text-texto-2">{descricao}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {rodape && <div className="mt-5 text-center text-sm text-texto-2">{rodape}</div>}
      </div>
    </div>
  );
}
