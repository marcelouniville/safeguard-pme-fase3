"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Copy } from "lucide-react";
import { Aviso, Botao } from "@/components/ui";
import { api } from "@/lib/utils";

export function IniciarDiagnostico({ idEmpresa, temAnterior, rotulo = "Iniciar diagnóstico" }: { idEmpresa: number; temAnterior: boolean; rotulo?: string }) {
  const router = useRouter();
  const [carregando, setCarregando] = useState<"novo" | "copia" | null>(null);
  const [erro, setErro] = useState<string>();
  async function iniciar(reaproveitar: boolean) {
    setCarregando(reaproveitar ? "copia" : "novo");
    const r = await api<{ id: number }>("/api/diagnosticos", "POST", { idEmpresa, reaproveitar });
    setCarregando(null);
    if (!r.ok) return setErro(r.erro);
    router.push(`/painel/diagnosticos/${r.dados.id}`);
  }
  return (
    <div className="space-y-3">
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
      <div className="flex flex-wrap gap-2">
        {temAnterior && (
          <Botao onClick={() => iniciar(true)} carregando={carregando === "copia"} title="As respostas do último diagnóstico vêm preenchidas; revise só o que mudou.">
            <Copy className="size-4" /> Novo, partindo do anterior
          </Botao>
        )}
        <Botao variante={temAnterior ? "secundaria" : "primaria"} onClick={() => iniciar(false)} carregando={carregando === "novo"}>
          {temAnterior ? "Começar do zero" : rotulo} <ArrowRight className="size-4" />
        </Botao>
      </div>
    </div>
  );
}
