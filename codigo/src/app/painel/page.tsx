import Link from "next/link";
import { AlertOctagon, ArrowRight, Building2, CheckCircle2, Globe2, HelpCircle, ListChecks, ShieldCheck } from "lucide-react";
import { Medidor } from "@/components/graficos";
import { FormNovaEmpresa } from "@/components/painel/nova-empresa";
import { IniciarDiagnostico } from "@/components/painel/iniciar-diagnostico";
import { Barra, BotaoLink, CabecalhoPagina, Cartao, EstadoVazio, Metrica, Selo, SeloDemonstracao, TituloCartao } from "@/components/ui";
import { CONFIANCA, NIVEL_RISCO, corPontuacao } from "@/lib/rotulos";
import { dataBr } from "@/lib/utils";
import { consultar } from "@/server/db";
import { diagnosticosDaEmpresa, retratoDe } from "@/server/diagnosticos";
import { empresaAtual } from "@/server/empresas";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Visão geral" };

export default async function VisaoGeral() {
  const u = await exigirUsuario();
  const { atual } = await empresaAtual(u.id);
  if (!atual) {
    return (
      <>
        <CabecalhoPagina titulo={`Olá, ${u.nome.split(" ")[0]}`} descricao="Comece cadastrando a empresa que será avaliada. Você pode cadastrar outras depois." />
        <Cartao className="p-6"><TituloCartao icone={Building2} titulo="Cadastrar empresa" descricao="Usamos apenas o nome e o segmento para organizar seus diagnósticos." />
          <div className="mt-5"><FormNovaEmpresa aoCriar="/painel/diagnosticos" /></div></Cartao>
      </>
    );
  }
  const diags = await diagnosticosDaEmpresa(atual.id_empresa, u.id);
  const rascunho = diags.find((d) => d.status === "rascunho");
  const ultimo = diags.find((d) => d.status === "concluido");
  const retrato = ultimo ? (await retratoDe(ultimo.id_diagnostico, u.id)).retrato : null;
  const plano = ultimo ? await consultar<{ status: string; n: number }>(
    "SELECT status, COUNT(*) AS n FROM plano_item WHERE id_diagnostico = ? AND selecionado = TRUE GROUP BY status", [ultimo.id_diagnostico]) : [];
  const totalPlano = plano.reduce((s, p) => s + Number(p.n), 0);
  const feitos = plano.filter((p) => p.status === "implementada" || p.status === "validada").reduce((s, p) => s + Number(p.n), 0);
  const sites = await consultar<{ id_analise: number; host: string; status: string; pontuacao: number | null; nivel_risco: string | null; criada_em: Date }>(
    "SELECT id_analise, host, status, pontuacao, nivel_risco, criada_em FROM analise_site WHERE id_conta = ? ORDER BY criada_em DESC LIMIT 4", [u.id]);

  return (
    <>
      <CabecalhoPagina titulo="Visão geral" descricao={atual.nome} extra={atual.demonstracao ? <SeloDemonstracao /> : undefined}
        acoes={rascunho ? <BotaoLink href={`/painel/diagnosticos/${rascunho.id_diagnostico}`}>Continuar diagnóstico (etapa {rascunho.etapa_atual}) <ArrowRight className="size-4" /></BotaoLink> : undefined} />

      {!retrato ? (
        <EstadoVazio icone={ShieldCheck} titulo="Nenhum diagnóstico concluído ainda"
          descricao="Responda o questionário (cerca de 15 minutos, com salvamento automático) para ver a pontuação, os riscos e o plano de ação."
          acao={rascunho ? <BotaoLink href={`/painel/diagnosticos/${rascunho.id_diagnostico}`}>Continuar de onde parei</BotaoLink> : <IniciarDiagnostico idEmpresa={atual.id_empresa} temAnterior={false} />} />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
            <Cartao className="flex flex-col items-center justify-center p-6">
              <p className="mb-2 text-sm text-texto-2">Maturidade em segurança</p>
              <Medidor valor={retrato.resultado.pontuacao} faixa={retrato.resultado.faixa} />
              <p className="mt-3 text-xs text-texto-3">Diagnóstico de {dataBr(ultimo!.concluido_em)} · regras v{retrato.resultado.versaoRegras}</p>
              <BotaoLink href={`/painel/diagnosticos/${ultimo!.id_diagnostico}`} variante="secundaria" className="mt-4">Ver resultado completo</BotaoLink>
            </Cartao>
            <div className="grid gap-4 sm:grid-cols-2">
              <Metrica rotulo="Nível de risco" icone={AlertOctagon} valor={NIVEL_RISCO[retrato.resultado.nivelRisco].rotulo}
                cor={`var(--${NIVEL_RISCO[retrato.resultado.nivelRisco].tom})`}
                detalhe={retrato.resultado.criticos ? `${retrato.resultado.criticos} ponto(s) crítico(s) identificado(s)` : "Nenhum ponto crítico"} />
              <Metrica rotulo="Informações verificáveis" icone={CheckCircle2} valor={`${retrato.resultado.verificavelPct}%`}
                detalhe={CONFIANCA[retrato.resultado.confianca].rotulo + " no resultado"} />
              <Metrica rotulo="Pontos a confirmar" icone={HelpCircle} valor={retrato.resultado.pontosNaoVerificados}
                detalhe='Respondidos com "Não sei informar"' />
              <Cartao className="p-5">
                <div className="flex items-center justify-between text-sm text-texto-2">Plano de ação<ListChecks className="size-4 text-texto-3" /></div>
                <div className="mt-2 text-2xl font-semibold">{feitos}<span className="text-base font-normal text-texto-3">/{totalPlano} concluídas</span></div>
                <Barra valor={totalPlano ? (100 * feitos) / totalPlano : 0} cor="var(--sucesso)" className="mt-3" rotulo="Progresso do plano" />
                <Link href="/painel/plano" className="mt-3 inline-flex items-center gap-1 text-xs text-primaria hover:underline">Abrir plano <ArrowRight className="size-3" /></Link>
              </Cartao>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Cartao>
              <TituloCartao icone={AlertOctagon} titulo="Riscos mais relevantes" descricao="Ordenados pela gravidade, considerando o contexto da empresa." />
              <ul className="divide-y divide-borda p-2">
                {retrato.resultado.fragilidades.slice(0, 5).map((f) => (
                  <li key={f.pergunta} className="flex items-start justify-between gap-3 px-3 py-3">
                    <div><p className="text-sm">{f.texto}</p><p className="mt-0.5 text-xs text-texto-3">{f.categoria} · resposta: {f.resposta}</p></div>
                    <Selo tom={f.severidade === "critica" ? "perigo" : f.severidade === "alta" ? "laranja" : f.severidade === "media" ? "alerta" : "neutro"}>
                      {f.severidade === "critica" ? "Crítico" : f.severidade === "alta" ? "Alto" : f.severidade === "media" ? "Moderado" : "Baixo"}
                    </Selo>
                  </li>
                ))}
                {retrato.resultado.fragilidades.length === 0 && <li className="px-3 py-6 text-center text-sm text-texto-2">Nenhuma fragilidade identificada nas respostas verificadas.</li>}
              </ul>
            </Cartao>
            <Cartao>
              <TituloCartao icone={ShieldCheck} titulo="Próximas ações" descricao="As primeiras do plano recomendado." acao={<BotaoLink href="/painel/investimento" variante="fantasma" className="h-8 px-3">Plano de investimento</BotaoLink>} />
              <ul className="divide-y divide-borda p-2">
                {retrato.recomendacoes.slice(0, 5).map((r) => (
                  <li key={r.rec.codigo} className="flex items-center justify-between gap-3 px-3 py-3">
                    <p className="text-sm">{r.rec.titulo}</p>
                    <span className="shrink-0 text-xs text-texto-3">{r.custo.gratuito ? "Sem custo" : "Com investimento"}</span>
                  </li>
                ))}
              </ul>
            </Cartao>
          </div>
        </>
      )}

      <Cartao className="mt-4">
        <TituloCartao icone={Globe2} titulo="Análises de websites recentes" acao={<BotaoLink href="/painel/sites" variante="fantasma" className="h-8 px-3">Analisar site</BotaoLink>} />
        {sites.length === 0 ? <p className="p-5 text-sm text-texto-2">Nenhum site analisado ainda.</p> : (
          <ul className="divide-y divide-borda p-2">
            {sites.map((s) => (
              <li key={s.id_analise}>
                <Link href={`/painel/sites/${s.id_analise}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-cartao-2">
                  <span className="text-sm">{s.host}<span className="ml-2 text-xs text-texto-3">{dataBr(s.criada_em)}</span></span>
                  {s.status === "concluida" ? <span className="text-sm font-semibold" style={{ color: corPontuacao(s.pontuacao) }}>{s.pontuacao}/100</span>
                    : <Selo tom={s.status === "falhou" ? "perigo" : "primaria"}>{s.status === "falhou" ? "Falhou" : "Em andamento"}</Selo>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  );
}
