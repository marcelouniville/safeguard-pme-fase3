import { CabecalhoPagina, Cartao, TituloCartao } from "@/components/ui";
import { dataHoraBr } from "@/lib/utils";
import { consultar } from "@/server/db";

export const metadata = { title: "Auditoria e erros" };

export default async function AdminRegistros(props: PageProps<"/admin/registros">) {
  const sp = await props.searchParams;
  const filtro = typeof sp.acao === "string" && /^[a-z_]{2,60}$/.test(sp.acao) ? sp.acao : null;
  const auditoria = await consultar<{ id_auditoria: number; acao: string; alvo_tipo: string | null; alvo_id: number | null; justificativa: string | null; detalhe: unknown; ip: string | null; criado_em: Date; email: string | null }>(
    `SELECT a.id_auditoria, a.acao, a.alvo_tipo, a.alvo_id, a.justificativa, a.detalhe, a.ip, a.criado_em, c.email
       FROM auditoria a LEFT JOIN conta c ON c.id_conta = a.id_conta_ator
      ${filtro ? "WHERE a.acao LIKE ?" : ""} ORDER BY a.id_auditoria DESC LIMIT 100`, filtro ? [`${filtro}%`] : []);
  const erros = await consultar<{ id_log: number; origem: string; mensagem: string; criado_em: Date }>(
    "SELECT id_log, origem, mensagem, criado_em FROM log_erro ORDER BY id_log DESC LIMIT 50");
  const atalhos = [["", "Tudo"], ["admin", "Ações de admin"], ["admin_acesso_empresa", "Acessos a empresas"], ["regras", "Regras"], ["login", "Login"], ["config", "Configuração"]];
  return (
    <>
      <CabecalhoPagina titulo="Auditoria e erros" descricao="A auditoria é só de inclusão: o banco recusa alterar ou apagar registros. Os erros não guardam corpo de requisição, senhas nem tokens." />
      <Cartao className="mb-4 overflow-x-auto">
        <TituloCartao titulo="Auditoria" descricao="Últimos 100 registros" acao={
          <div className="flex flex-wrap gap-1">{atalhos.map(([k, r]) => <a key={k} href={k ? `?acao=${k}` : "?"} className={`rounded-lg px-2 py-1 text-xs ${(filtro ?? "") === k ? "bg-primaria-suave text-primaria" : "text-texto-2 hover:bg-cartao-2"}`}>{r}</a>)}</div>} />
        <table className="w-full min-w-[860px] text-sm">
          <thead className="text-left text-xs text-texto-3"><tr className="border-b border-borda"><th className="p-3 font-medium">Quando</th><th className="p-3 font-medium">Quem</th><th className="p-3 font-medium">Ação</th><th className="p-3 font-medium">Alvo</th><th className="p-3 font-medium">Motivo / detalhe</th></tr></thead>
          <tbody>
            {auditoria.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-texto-3">Nenhum registro.</td></tr>}
            {auditoria.map((a) => (
              <tr key={a.id_auditoria} className="border-b border-borda align-top last:border-0">
                <td className="p-3 text-xs whitespace-nowrap text-texto-2">{dataHoraBr(a.criado_em)}</td>
                <td className="p-3 text-xs">{a.email ?? "—"}{a.ip && <span className="block text-texto-3">{a.ip}</span>}</td>
                <td className="p-3 font-mono text-xs">{a.acao}</td>
                <td className="p-3 text-xs text-texto-2">{a.alvo_tipo ? `${a.alvo_tipo} #${a.alvo_id ?? ""}` : "—"}</td>
                <td className="p-3 text-xs text-texto-2">{a.justificativa && <p className="text-texto">“{a.justificativa}”</p>}{a.detalhe ? <code className="break-all text-[11px] text-texto-3">{JSON.stringify(a.detalhe)}</code> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>
      <Cartao className="overflow-x-auto">
        <TituloCartao titulo="Erros da aplicação" descricao="Últimos 50" />
        <table className="w-full min-w-[700px] text-sm"><tbody>
          {erros.length === 0 && <tr><td className="p-6 text-center text-texto-3">Nenhum erro registrado.</td></tr>}
          {erros.map((e) => (
            <tr key={e.id_log} className="border-t border-borda first:border-0"><td className="p-3 text-xs whitespace-nowrap text-texto-2">{dataHoraBr(e.criado_em)}</td><td className="p-3 font-mono text-xs">{e.origem}</td><td className="p-3 text-xs">{e.mensagem}</td></tr>
          ))}
        </tbody></table>
      </Cartao>
    </>
  );
}
