"use client";
import { useState } from "react";
import { Eye, X } from "lucide-react";
import { AcaoJustificada } from "./acao-justificada";
import { Cartao, Selo } from "@/components/ui";
import { NIVEL_RISCO } from "@/lib/rotulos";
import { dataBr } from "@/lib/utils";

export type LinhaEmpresa = { id: number; segmento: string; colaboradores: number; diagnosticos: number; criada: string; demonstracao: boolean };
type Detalhe = { id_empresa: number; nome: string; segmento: string; numero_colaboradores: number; email: string; criada_em: string;
  diagnosticos: { id_diagnostico: number; status: string; pontuacao: number | null; nivel_risco: string | null; concluido_em: string | null }[] };

export function TabelaEmpresas({ linhas }: { linhas: LinhaEmpresa[] }) {
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <Cartao className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead className="text-left text-xs text-texto-3"><tr className="border-b border-borda">
            <th className="p-3 font-medium">Código</th><th className="p-3 font-medium">Segmento</th><th className="p-3 font-medium">Colaboradores</th>
            <th className="p-3 font-medium">Diagnósticos</th><th className="p-3 font-medium">Criada</th><th className="p-3" />
          </tr></thead>
          <tbody>
            {linhas.map((e) => (
              <tr key={e.id} className="border-b border-borda last:border-0">
                <td className="p-3 tabular-nums">#{e.id}{e.demonstracao && <Selo tom="alerta" className="ml-2">Demonstração</Selo>}</td>
                <td className="p-3">{e.segmento}</td><td className="p-3 tabular-nums">{e.colaboradores}</td>
                <td className="p-3 tabular-nums">{e.diagnosticos}</td><td className="p-3 text-texto-2">{dataBr(e.criada)}</td>
                <td className="p-3 text-right">
                  <AcaoJustificada rotulo="Acessar dados" url={`/api/admin/empresas/${e.id}/acesso`} metodo="POST" minimo={15} aoConcluir={(d) => setDetalhe(d as Detalhe)}>
                    <span className="inline-flex items-center gap-1"><Eye className="size-3.5" />Acessar dados</span>
                  </AcaoJustificada>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>
      <Cartao className="h-fit p-5">
        {!detalhe ? <p className="text-sm text-texto-2">Nome, responsável e resultados de uma empresa só aparecem depois de você informar o motivo do acesso. Cada acesso fica registrado em Auditoria.</p> : (
          <div className="text-sm">
            <div className="flex items-start justify-between gap-2">
              <div><p className="font-semibold">{detalhe.nome}</p><p className="text-xs text-texto-3">#{detalhe.id_empresa} · {detalhe.segmento} · {detalhe.numero_colaboradores} colaboradores</p></div>
              <button onClick={() => setDetalhe(null)} aria-label="Fechar" className="rounded-lg p-1 text-texto-3 hover:bg-cartao-2"><X className="size-4" /></button>
            </div>
            <p className="mt-3 text-xs text-texto-2">Conta responsável: {detalhe.email}</p>
            <p className="mt-4 text-xs font-medium text-texto-3">Diagnósticos</p>
            <ul className="mt-2 space-y-2">
              {detalhe.diagnosticos.length === 0 && <li className="text-texto-3">Nenhum.</li>}
              {detalhe.diagnosticos.map((d) => (
                <li key={d.id_diagnostico} className="flex items-center justify-between rounded-lg bg-fundo-2 px-3 py-2">
                  <span>#{d.id_diagnostico} · {d.status === "concluido" ? dataBr(d.concluido_em) : "em andamento"}</span>
                  {d.pontuacao != null && d.nivel_risco ? <Selo tom={NIVEL_RISCO[d.nivel_risco].tom}>{d.pontuacao}/100</Selo> : null}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] text-texto-3">Acesso registrado na auditoria com o seu motivo.</p>
          </div>
        )}
      </Cartao>
    </div>
  );
}
