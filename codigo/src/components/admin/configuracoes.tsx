"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Botao, Cartao, TituloCartao } from "@/components/ui";
import { api, cn } from "@/lib/utils";

type Item = { chave: string; descricao: string; valor: boolean | number };

export function Flags({ itens }: { itens: Item[] }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string>();
  const [erro, setErro] = useState<string>();
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [ret, setRet] = useState<string>();
  async function gravar(chave: string, valor: boolean | number) {
    setOcupado(chave); setErro(undefined);
    const r = await api("/api/admin/config", "PUT", { chave, valor });
    setOcupado(undefined);
    if (r.ok) router.refresh(); else setErro(r.erro);
  }
  const ROTULOS: Record<string, string> = { cadastro_aberto: "Cadastro de novas contas", analise_sites: "Analisador de websites", assistente_ia: "IA no assistente", retencao_analises_dias: "Retenção de análises de site (dias)" };
  return (
    <Cartao className="p-5">
      <TituloCartao titulo="Funcionalidades" descricao="Mudanças valem na hora e ficam registradas na auditoria com o valor anterior." />
      <ul className="mt-4 divide-y divide-borda">
        {itens.map((it) => (
          <li key={it.chave} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0 max-w-lg flex-1"><p className="text-sm font-medium">{ROTULOS[it.chave] ?? it.chave}</p><p className="text-xs text-texto-2">{it.descricao}</p></div>
            {typeof it.valor === "boolean" ? (
              <button role="switch" aria-checked={it.valor} aria-label={ROTULOS[it.chave]} disabled={ocupado === it.chave} onClick={() => gravar(it.chave, !it.valor)}
                className={cn("relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50", it.valor ? "bg-primaria" : "bg-borda-forte")}>
                <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", it.valor ? "left-[22px]" : "left-0.5")} />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <input type="number" min={30} max={3650} aria-label={ROTULOS[it.chave]} value={rascunho[it.chave] ?? String(it.valor)} onChange={(e) => setRascunho({ ...rascunho, [it.chave]: e.target.value })}
                  className="h-9 w-24 rounded-lg border border-borda bg-fundo-2 px-2 text-right tabular-nums" />
                <Botao variante="secundaria" className="h-9" carregando={ocupado === it.chave} disabled={(rascunho[it.chave] ?? String(it.valor)) === String(it.valor)} onClick={() => gravar(it.chave, Number(rascunho[it.chave]))}>Salvar</Botao>
              </div>
            )}
          </li>
        ))}
      </ul>
      {erro && <p role="alert" className="mt-2 text-sm text-perigo">{erro}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-fundo-2 p-3 text-sm">
        <span className="flex-1 text-texto-2">Limpeza de retenção: apaga sessões vencidas e análises de site mais antigas que o prazo acima.</span>
        <Botao variante="secundaria" carregando={ocupado === "ret"} onClick={async () => { setOcupado("ret"); const r = await api<{ dias: number }>("/api/admin/retencao", "POST"); setOcupado(undefined); setRet(r.ok ? `Retenção aplicada (prazo de ${r.dados.dias} dias).` : r.erro); }}>Aplicar agora</Botao>
        {ret && <span role="status" className="w-full text-xs text-texto-2">{ret}</span>}
      </div>
    </Cartao>
  );
}
