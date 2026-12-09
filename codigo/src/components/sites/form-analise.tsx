"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Globe2, ShieldCheck } from "lucide-react";
import { Aviso, Botao, Campo, classeEntrada } from "@/components/ui";
import { api } from "@/lib/utils";

export function FormAnalise() {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [carregando, setCarregando] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("autorizado") !== "on") return setErro("Confirme que você tem autorização para avaliar este domínio.");
    setCarregando(true);
    const r = await api<{ id: number }>("/api/sites", "POST", { url: f.get("url"), autorizado: true });
    setCarregando(false);
    if (!r.ok) return setErro(r.erro);
    router.push(`/painel/sites/${r.dados.id}`);
  }
  return (
    <form onSubmit={enviar} className="space-y-4">
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
      <Campo rotulo="Endereço do site" id="url" ajuda="Exemplo: www.suaempresa.com.br. Só HTTP/HTTPS nas portas padrão; endereços internos são recusados.">
        <div className="relative"><Globe2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-texto-3" />
          <input id="url" name="url" required maxLength={2048} className={`${classeEntrada} pl-9`} placeholder="https://www.suaempresa.com.br" autoComplete="url" /></div>
      </Campo>
      <label className="flex items-start gap-3 rounded-xl border border-borda bg-fundo-2 p-4 text-sm">
        <input type="checkbox" name="autorizado" required className="mt-0.5 size-4 accent-[var(--primaria)]" />
        <span>Confirmo que sou responsável por este domínio ou que tenho autorização para avaliar sua segurança.
          <span className="mt-1 block text-xs text-texto-3">A confirmação fica registrada com data e hora.</span></span>
      </label>
      <Botao type="submit" carregando={carregando}><ShieldCheck className="size-4" />Iniciar análise</Botao>
    </form>
  );
}
