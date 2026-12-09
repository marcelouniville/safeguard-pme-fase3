import { AcaoJustificada } from "@/components/admin/acao-justificada";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui";
import { dataBr, dataHoraBr } from "@/lib/utils";
import { consultar } from "@/server/db";
import { exigirAdmin } from "@/server/sessao";

export const metadata = { title: "Usuários e permissões" };

export default async function AdminUsuarios() {
  const eu = await exigirAdmin();
  const contas = await consultar<{ id_conta: number; nome: string; email: string; papel: string; ativo: number; totp_ativo: number; demonstracao: number; criado_em: Date; ultimo_acesso: Date | null; empresas: number }>(
    `SELECT c.id_conta, c.nome, c.email, c.papel, c.ativo, c.totp_ativo, c.demonstracao, c.criado_em, c.ultimo_acesso,
            (SELECT COUNT(*) FROM empresa e WHERE e.id_conta = c.id_conta) AS empresas
       FROM conta c ORDER BY c.criado_em DESC LIMIT 200`);
  return (
    <>
      <CabecalhoPagina titulo="Usuários e permissões" descricao="Papéis: usuário (acesso só aos próprios dados) e administrador (gestão da plataforma). Toda mudança pede motivo e encerra as sessões da conta." />
      <Cartao className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="text-left text-xs text-texto-3"><tr className="border-b border-borda">
            <th className="p-3 font-medium">Conta</th><th className="p-3 font-medium">Papel</th><th className="p-3 font-medium">Situação</th>
            <th className="p-3 font-medium">2FA</th><th className="p-3 font-medium">Empresas</th><th className="p-3 font-medium">Criada / último acesso</th><th className="p-3" />
          </tr></thead>
          <tbody>
            {contas.map((c) => {
              const travada = c.id_conta === eu.id || Boolean(c.demonstracao);
              return (
                <tr key={c.id_conta} className="border-b border-borda last:border-0">
                  <td className="p-3"><p className="font-medium">{c.nome}</p><p className="text-xs text-texto-3">{c.email}</p></td>
                  <td className="p-3"><Selo tom={c.papel === "admin" ? "primaria" : "neutro"}>{c.papel === "admin" ? "Administrador" : "Usuário"}</Selo>{c.demonstracao ? <Selo tom="alerta" className="ml-1">Demonstração</Selo> : null}</td>
                  <td className="p-3"><Selo tom={c.ativo ? "sucesso" : "perigo"}>{c.ativo ? "Ativa" : "Desativada"}</Selo></td>
                  <td className="p-3 text-texto-2">{c.totp_ativo ? "Ativo" : "Não"}</td>
                  <td className="p-3 tabular-nums">{c.empresas}</td>
                  <td className="p-3 text-xs text-texto-2">{dataBr(c.criado_em)}<br />{c.ultimo_acesso ? dataHoraBr(c.ultimo_acesso) : "nunca entrou"}</td>
                  <td className="p-3 text-right">
                    {travada ? <span className="text-xs text-texto-3">{c.id_conta === eu.id ? "sua conta" : "protegida"}</span> : (
                      <div className="flex justify-end gap-1">
                        <AcaoJustificada url={`/api/admin/usuarios/${c.id_conta}`} corpo={{ acao: c.ativo ? "desativar" : "ativar" }} rotulo={c.ativo ? "Desativar" : "Reativar"} perigo={Boolean(c.ativo)} />
                        <AcaoJustificada url={`/api/admin/usuarios/${c.id_conta}`} corpo={{ acao: c.papel === "admin" ? "tornar_usuario" : "tornar_admin" }} rotulo={c.papel === "admin" ? "Remover admin" : "Tornar admin"} />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Cartao>
    </>
  );
}
