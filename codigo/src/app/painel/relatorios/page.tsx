import Link from "next/link";
import { FileDown, FileText } from "lucide-react";
import { BotaoLink, CabecalhoPagina, Cartao, EstadoVazio, Selo } from "@/components/ui";
import { NIVEL_RISCO, corPontuacao } from "@/lib/rotulos";
import { dataBr } from "@/lib/utils";
import { consultar } from "@/server/db";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Meus relatórios" };

export default async function Relatorios() {
  const u = await exigirUsuario();
  const lista = await consultar<{ id_diagnostico: number; empresa: string; concluido_em: Date; pontuacao: number; nivel_risco: string; demonstracao: number }>(
    `SELECT d.id_diagnostico, e.nome AS empresa, d.concluido_em, d.pontuacao, d.nivel_risco, e.demonstracao
       FROM diagnostico d JOIN empresa e ON e.id_empresa = d.id_empresa
      WHERE e.id_conta = ? AND d.status = 'concluido' ORDER BY d.concluido_em DESC`, [u.id]);
  return (
    <>
      <CabecalhoPagina titulo="Meus relatórios" descricao="O executivo resume riscos, prioridades e custos para a gestão; o técnico traz metodologia, todas as fragilidades e as recomendações completas para o responsável de TI." />
      {lista.length === 0 ? (
        <EstadoVazio icone={FileText} titulo="Nenhum relatório disponível" descricao="Os relatórios ficam disponíveis assim que um diagnóstico é concluído."
          acao={<BotaoLink href="/painel/diagnosticos">Ir para o diagnóstico</BotaoLink>} />
      ) : (
        <Cartao>
          <ul className="divide-y divide-borda p-2">
            {lista.map((d) => (
              <li key={d.id_diagnostico} className="flex flex-wrap items-center justify-between gap-3 px-3 py-4">
                <div className="flex items-center gap-4">
                  <span className="w-12 text-center text-xl font-semibold" style={{ color: corPontuacao(d.pontuacao) }}>{d.pontuacao}</span>
                  <div>
                    <Link href={`/painel/diagnosticos/${d.id_diagnostico}`} className="font-medium hover:underline">{d.empresa}</Link>
                    <p className="text-sm text-texto-3">Diagnóstico de {dataBr(d.concluido_em)}{d.demonstracao ? " · demonstração" : ""}</p>
                  </div>
                  <Selo tom={NIVEL_RISCO[d.nivel_risco].tom}>{NIVEL_RISCO[d.nivel_risco].rotulo}</Selo>
                </div>
                <div className="flex gap-2">
                  <BotaoLink href={`/api/relatorios/diagnostico/${d.id_diagnostico}?versao=executiva`} prefetch={false} variante="secundaria" target="_blank"><FileDown className="size-4" />Executivo</BotaoLink>
                  <BotaoLink href={`/api/relatorios/diagnostico/${d.id_diagnostico}?versao=tecnica`} prefetch={false} variante="secundaria" target="_blank"><FileDown className="size-4" />Técnico</BotaoLink>
                </div>
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </>
  );
}
