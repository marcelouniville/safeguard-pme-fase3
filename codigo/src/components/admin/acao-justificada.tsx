"use client";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Botao } from "@/components/ui";
import { api, cn } from "@/lib/utils";

/** Botão que só executa depois de o administrador escrever o motivo; o servidor grava o motivo na auditoria. */
export function AcaoJustificada({ rotulo, url, metodo = "PATCH", corpo, minimo = 10, perigo, aoConcluir, children }: {
  rotulo: string; url: string; metodo?: string; corpo?: Record<string, unknown>; minimo?: number; perigo?: boolean;
  aoConcluir?: (dados: unknown) => void; children?: ReactNode;
}) {
  const router = useRouter();
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string>();
  const [carregando, setCarregando] = useState(false);
  async function confirmar() {
    setCarregando(true); setErro(undefined);
    const r = await api(url, metodo, { ...corpo, justificativa: motivo });
    setCarregando(false);
    if (!r.ok) { setErro(r.erro); return; }
    setAberto(false); setMotivo("");
    if (aoConcluir) aoConcluir(r.dados); else router.refresh();
  }
  return (
    <Popover.Root open={aberto} onOpenChange={setAberto}>
      <Popover.Trigger asChild>
        <button className={cn("rounded-lg px-2 py-1 text-xs font-medium hover:bg-cartao-2", perigo ? "text-perigo" : "text-primaria")}>{children ?? rotulo}</button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-50 w-80 rounded-xl border border-borda bg-cartao p-4 shadow-xl">
          <label htmlFor={id} className="text-sm font-medium">{rotulo}: motivo</label>
          <textarea id={id} value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={500}
            placeholder="Ex.: chamado 123, pedido do titular por e-mail..." className="mt-2 w-full rounded-lg border border-borda bg-fundo-2 p-2 text-sm focus:border-primaria focus:outline-none" />
          <p className="mt-1 text-[11px] text-texto-3">O motivo fica registrado na auditoria, que não pode ser apagada.</p>
          {erro && <p role="alert" className="mt-2 text-xs text-perigo">{erro}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <Botao variante="fantasma" className="h-8 px-3" onClick={() => setAberto(false)}>Cancelar</Botao>
            <Botao variante={perigo ? "perigo" : "primaria"} className="h-8 px-3" carregando={carregando} disabled={motivo.trim().length < minimo} onClick={confirmar}>Confirmar</Botao>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
