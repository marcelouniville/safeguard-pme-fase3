import { notFound } from "next/navigation";
import { Questionario } from "@/components/diagnostico/questionario";
import { ResultadoDiagnostico } from "@/components/diagnostico/resultado";
import { dataBr } from "@/lib/utils";
import { respostasDoDiagnostico, retratoDe } from "@/server/diagnosticos";
import { ErroHttp } from "@/server/http";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Diagnóstico" };

export default async function PaginaDiagnostico({ params }: PageProps<"/painel/diagnosticos/[id]">) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const naoAchou = (e: unknown): never => {
    if (e instanceof ErroHttp && e.status === 404) notFound();
    throw e;
  };
  const { linha, respostas, catalogo } = await respostasDoDiagnostico(id, u.id).catch(naoAchou);
  if (linha.status === "rascunho") {
    // O questionário só precisa das perguntas; recomendações ficam no servidor.
    return <Questionario id={id} catalogo={{ ...catalogo, recomendacoes: [] }} inicial={respostas} etapaInicial={linha.etapa_atual} empresa={linha.empresa} />;
  }
  const { retrato } = await retratoDe(id, u.id).catch(naoAchou);
  return <ResultadoDiagnostico retrato={retrato} id={id} empresa={linha.empresa} concluidoEm={dataBr(linha.concluido_em)} demonstracao={Boolean(linha.demonstracao)} />;
}
