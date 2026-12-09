import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { FormNovaEmpresa } from "@/components/painel/nova-empresa";
import { IniciarDiagnostico } from "@/components/painel/iniciar-diagnostico";
import { BotaoLink, CabecalhoPagina, Cartao, EstadoVazio, Selo, SeloDemonstracao, TituloCartao } from "@/components/ui";
import { NIVEL_RISCO, corPontuacao } from "@/lib/rotulos";
import { dataBr } from "@/lib/utils";
import { diagnosticosDaEmpresa } from "@/server/diagnosticos";
import { empresaAtual } from "@/server/empresas";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Diagnóstico empresarial" };

export default async function Diagnosticos() {
  const u = await exigirUsuario();
  const { atual } = await empresaAtual(u.id);
  if (!atual) {
    return (
      <>
        <CabecalhoPagina titulo="Diagnóstico empresarial" descricao="Cadastre a empresa para começar." />
        <Cartao className="p-6"><FormNovaEmpresa /></Cartao>
      </>
    );
  }
  const lista = await diagnosticosDaEmpresa(atual.id_empresa, u.id);
  const rascunho = lista.find((d) => d.status === "rascunho");
  const temConcluido = lista.some((d) => d.status === "concluido");
  return (
    <>
      <CabecalhoPagina titulo="Diagnóstico empresarial" descricao={`${atual.nome}: questionário em 10 etapas, com salvamento automático.`}
        extra={atual.demonstracao ? <SeloDemonstracao /> : undefined} />
      <Cartao className="mb-6 p-6">
        {rascunho ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><p className="font-medium">Há um diagnóstico em andamento</p><p className="text-sm text-texto-2">Parado na etapa {rascunho.etapa_atual} de 10 · atualizado em {dataBr(rascunho.atualizado_em)}</p></div>
            <BotaoLink href={`/painel/diagnosticos/${rascunho.id_diagnostico}`}>Continuar <ArrowRight className="size-4" /></BotaoLink>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><p className="font-medium">{temConcluido ? "Fazer uma nova avaliação" : "Comece o primeiro diagnóstico"}</p>
              <p className="text-sm text-texto-2">{temConcluido ? "Partindo do anterior, você revisa só o que mudou. Cada diagnóstico concluído fica guardado para comparação." : "Cerca de 15 minutos. Toda pergunta técnica aceita \"Não sei informar\"."}</p></div>
            <IniciarDiagnostico idEmpresa={atual.id_empresa} temAnterior={temConcluido} />
          </div>
        )}
      </Cartao>
      <Cartao>
        <TituloCartao icone={ShieldCheck} titulo="Histórico" />
        {lista.length === 0 ? <div className="p-5"><EstadoVazio titulo="Nenhum diagnóstico ainda" descricao="Os diagnósticos concluídos aparecem aqui." /></div> : (
          <div className="overflow-x-auto p-2">
            <table className="w-full text-left text-sm">
              <thead className="text-texto-3"><tr><th className="px-3 py-2 font-medium">Início</th><th className="px-3 py-2 font-medium">Situação</th><th className="px-3 py-2 font-medium">Pontuação</th><th className="px-3 py-2 font-medium">Risco</th><th className="px-3 py-2 font-medium">Verificável</th><th /></tr></thead>
              <tbody className="divide-y divide-borda">
                {lista.map((d) => (
                  <tr key={d.id_diagnostico}>
                    <td className="px-3 py-3">{dataBr(d.iniciado_em)}</td>
                    <td className="px-3 py-3">{d.status === "concluido" ? <Selo tom="sucesso">Concluído</Selo> : <Selo tom="primaria">Em andamento</Selo>}</td>
                    <td className="px-3 py-3 font-semibold" style={{ color: corPontuacao(d.pontuacao) }}>{d.pontuacao ?? "-"}</td>
                    <td className="px-3 py-3">{d.nivel_risco ? <Selo tom={NIVEL_RISCO[d.nivel_risco].tom}>{NIVEL_RISCO[d.nivel_risco].rotulo}</Selo> : "-"}</td>
                    <td className="px-3 py-3">{d.verificavel_pct !== null ? `${d.verificavel_pct}%` : "-"}</td>
                    <td className="px-3 py-3 text-right"><Link href={`/painel/diagnosticos/${d.id_diagnostico}`} className="text-primaria hover:underline">{d.status === "concluido" ? "Ver resultado" : "Continuar"}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>
    </>
  );
}
