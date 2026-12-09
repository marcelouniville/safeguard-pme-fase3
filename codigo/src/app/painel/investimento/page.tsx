import { Wallet } from "lucide-react";
import { Simulador } from "@/components/investimento/simulador";
import { BotaoLink, CabecalhoPagina, EstadoVazio, SeloDemonstracao } from "@/components/ui";
import { catalogoDaVersao } from "@/server/catalogo";
import { consultar } from "@/server/db";
import { ultimoConcluido } from "@/server/diagnosticos";
import { empresaAtual } from "@/server/empresas";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Plano de investimento" };

export default async function Investimento() {
  const u = await exigirUsuario();
  const { atual } = await empresaAtual(u.id);
  const ultimo = atual ? await ultimoConcluido(atual.id_empresa, u.id) : null;
  if (!ultimo) {
    return (
      <>
        <CabecalhoPagina titulo="Plano de investimento" />
        <EstadoVazio icone={Wallet} titulo="Conclua um diagnóstico primeiro" descricao="Os cenários de investimento são montados a partir dos riscos identificados e do orçamento informado."
          acao={<BotaoLink href="/painel/diagnosticos">Ir para o diagnóstico</BotaoLink>} />
      </>
    );
  }
  const catalogo = await catalogoDaVersao(ultimo.linha.id_versao);
  const selecionados = await consultar<{ codigo: string }>(
    `SELECT r.codigo FROM plano_item pi JOIN recomendacao r ON r.id_recomendacao = pi.id_recomendacao WHERE pi.id_diagnostico = ? AND pi.selecionado = TRUE`,
    [ultimo.linha.id_diagnostico]);
  return (
    <>
      <CabecalhoPagina titulo="Plano de investimento" extra={atual?.demonstracao ? <SeloDemonstracao /> : undefined}
        descricao="Três cenários prontos e um simulador. Ajuste o orçamento e escolha as melhorias: os totais e a pontuação projetada são recalculados na hora." />
      <Simulador idDiagnostico={ultimo.linha.id_diagnostico} catalogo={catalogo} respostas={ultimo.retrato.respostas}
        selecaoInicial={selecionados.map((s) => s.codigo)} />
    </>
  );
}
