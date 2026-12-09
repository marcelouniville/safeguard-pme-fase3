import { Flags } from "@/components/admin/configuracoes";
import { CabecalhoPagina, Cartao, Selo, TituloCartao } from "@/components/ui";
import { chaveIaPresente } from "@/server/assistente";
import { lerConfig, PADROES } from "@/server/config";

export const metadata = { title: "Funcionalidades e integrações" };

export default async function AdminConfig() {
  const c = await lerConfig();
  const ia = chaveIaPresente();
  const integracoes = [
    { nome: "API do Claude (assistente)", ok: ia, texto: ia ? `Chave presente no servidor. Modelo: ${process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5"}.${c.assistente_ia ? "" : " Desligada pela funcionalidade acima."}` : "Sem ANTHROPIC_API_KEY: o assistente responde por regras e a tela avisa o usuário." },
    { nome: "Google Safe Browsing (reputação do site)", ok: Boolean(process.env.SAFE_BROWSING_API_KEY?.trim()), texto: process.env.SAFE_BROWSING_API_KEY?.trim() ? "Chave presente: a análise consulta a reputação do domínio." : "Sem chave: a verificação de reputação aparece como \"Não verificado\", nunca com resultado simulado." },
    { nome: "DNS público", ok: true, texto: "Consultas de SPF, DMARC, DKIM e CAA pelo resolvedor do servidor. Não exige chave." },
    { nome: "Envio de e-mail", ok: false, texto: "Não disponível nesta versão: recuperação de senha e avisos por e-mail não são enviados." },
  ];
  return (
    <>
      <CabecalhoPagina titulo="Funcionalidades e integrações" descricao="Chaves de integração ficam só no servidor (arquivo .env) e nunca são exibidas nem enviadas ao navegador." />
      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Flags itens={(Object.keys(PADROES) as (keyof typeof PADROES)[]).map((k) => ({ chave: k, descricao: PADROES[k].descricao, valor: c[k] }))} />
        <Cartao className="h-fit p-5">
          <TituloCartao titulo="Integrações" />
          <ul className="mt-4 space-y-3">
            {integracoes.map((i) => (
              <li key={i.nome} className="rounded-xl bg-fundo-2 p-3 text-sm">
                <div className="flex items-center justify-between gap-2"><span className="font-medium">{i.nome}</span><Selo tom={i.ok ? "sucesso" : "neutro"}>{i.ok ? "Configurada" : "Não configurada"}</Selo></div>
                <p className="mt-1 text-xs text-texto-2">{i.texto}</p>
              </li>
            ))}
          </ul>
        </Cartao>
      </div>
    </>
  );
}
