import { lerConfig } from "@/server/config";
import Link from "next/link";
import { Ban, Globe2, ShieldCheck } from "lucide-react";
import { FormAnalise } from "@/components/sites/form-analise";
import { Aviso, CabecalhoPagina, Cartao, Selo, TituloCartao } from "@/components/ui";
import { NIVEL_RISCO, corPontuacao } from "@/lib/rotulos";
import { dataHoraBr } from "@/lib/utils";
import { consultar } from "@/server/db";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Análise de websites" };

export default async function Sites() {
  const u = await exigirUsuario();
  const ativo = (await lerConfig()).analise_sites;
  const lista = await consultar<{ id_analise: number; host: string; status: string; pontuacao: number | null; nivel_risco: string | null; criada_em: Date }>(
    "SELECT id_analise, host, status, pontuacao, nivel_risco, criada_em FROM analise_site WHERE id_conta = ? ORDER BY criada_em DESC LIMIT 50", [u.id]);
  return (
    <>
      <CabecalhoPagina titulo="Análise de websites" descricao="Verificação passiva da configuração de segurança pública do site: HTTPS, cabeçalhos, cookies, exposição de arquivos e registros DNS." />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Cartao className="p-6">{ativo ? <FormAnalise /> : <Aviso tom="alerta" titulo="Análise desativada">O administrador desativou temporariamente o analisador de websites. As análises anteriores continuam disponíveis abaixo.</Aviso>}</Cartao>
        <Cartao className="p-6 text-sm">
          <p className="flex items-center gap-2 font-medium"><ShieldCheck className="size-4 text-sucesso" />O que a análise faz</p>
          <p className="mt-2 text-texto-2">Lê só o que qualquer navegador recebe: a página inicial, os cabeçalhos da resposta, o certificado e registros DNS públicos. Faz no máximo algumas dezenas de requisições, com limite de tempo e tamanho.</p>
          <p className="mt-4 flex items-center gap-2 font-medium"><Ban className="size-4 text-perigo" />O que ela nunca faz</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-texto-2">
            <li>Tentativas de login, força bruta ou envio de formulários</li><li>Exploração de falhas (SQL injection, injeção de comandos, scripts)</li>
            <li>Varredura de portas ou acesso a áreas privadas</li><li>Qualquer ação que altere dados ou sobrecarregue o servidor</li>
          </ul>
        </Cartao>
      </div>
      <Cartao className="mt-4">
        <TituloCartao icone={Globe2} titulo="Análises realizadas" />
        {lista.length === 0 ? <p className="p-5 text-sm text-texto-2">Nenhuma análise ainda.</p> : (
          <ul className="divide-y divide-borda p-2">
            {lista.map((s) => (
              <li key={s.id_analise}>
                <Link href={`/painel/sites/${s.id_analise}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-cartao-2">
                  <span><span className="text-sm font-medium">{s.host}</span><span className="block text-xs text-texto-3">{dataHoraBr(s.criada_em)}</span></span>
                  {s.status === "concluida" ? (
                    <span className="flex items-center gap-3">{s.nivel_risco && <Selo tom={NIVEL_RISCO[s.nivel_risco].tom}>{NIVEL_RISCO[s.nivel_risco].rotulo}</Selo>}
                      <span className="w-14 text-right text-sm font-semibold" style={{ color: corPontuacao(s.pontuacao) }}>{s.pontuacao}/100</span></span>
                  ) : <Selo tom={s.status === "falhou" ? "perigo" : "primaria"}>{s.status === "falhou" ? "Não concluída" : "Em andamento"}</Selo>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  );
}
