"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Aviso, Botao, Campo, classeEntrada } from "@/components/ui";
import { api } from "@/lib/utils";

export function FormNovaEmpresa({ aoCriar }: { aoCriar?: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [carregando, setCarregando] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setCarregando(true);
    const r = await api("/api/empresas", "POST", { nome: f.get("nome"), segmento: f.get("segmento") });
    setCarregando(false);
    if (!r.ok) return setErro(r.erro);
    setErro(undefined);
    form.reset();
    if (aoCriar) router.push(aoCriar);
    router.refresh();
  }
  return (
    <form onSubmit={enviar} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      {erro && <div className="sm:col-span-3"><Aviso tom="perigo">{erro}</Aviso></div>}
      <Campo rotulo="Nome da empresa" id="nome-empresa"><input id="nome-empresa" name="nome" required maxLength={150} className={classeEntrada} placeholder="Ex.: Contabilidade Silva" /></Campo>
      <Campo rotulo="Segmento" id="segmento"><input id="segmento" name="segmento" required maxLength={80} className={classeEntrada} placeholder="Ex.: Serviços contábeis" /></Campo>
      <Botao type="submit" carregando={carregando}>Cadastrar empresa</Botao>
    </form>
  );
}
