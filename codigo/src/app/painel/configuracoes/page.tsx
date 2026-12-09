import { Building2, UserRound } from "lucide-react";
import { DoisFatores, PrivacidadeConta, TrocarSenha } from "@/components/conta/seguranca";
import { FormNovaEmpresa } from "@/components/painel/nova-empresa";
import { CabecalhoPagina, Cartao, SeloDemonstracao, TituloCartao } from "@/components/ui";
import { dataBr } from "@/lib/utils";
import { listarEmpresas } from "@/server/empresas";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Configurações" };

export default async function Configuracoes() {
  const u = await exigirUsuario();
  const empresas = await listarEmpresas(u.id);
  return (
    <>
      <CabecalhoPagina titulo="Configurações" descricao="Conta, segurança de acesso, empresas e privacidade." />
      <div className="space-y-4">
        <Cartao>
          <TituloCartao icone={UserRound} titulo="Conta" />
          <dl className="grid gap-4 p-5 text-sm sm:grid-cols-3">
            <div><dt className="text-texto-3">Nome</dt><dd className="mt-0.5">{u.nome}</dd></div>
            <div><dt className="text-texto-3">E-mail</dt><dd className="mt-0.5">{u.email}</dd></div>
            <div><dt className="text-texto-3">Perfil</dt><dd className="mt-0.5">{u.papel === "admin" ? "Administrador" : "Usuário"}</dd></div>
          </dl>
        </Cartao>
        <TrocarSenha demonstracao={u.demonstracao} />
        <DoisFatores ativo={u.totpAtivo} />
        <Cartao>
          <TituloCartao icone={Building2} titulo="Empresas" descricao="Cada empresa tem seus próprios diagnósticos e plano. Troque a empresa ativa pelo seletor no topo." />
          <ul className="divide-y divide-borda px-2">
            {empresas.map((e) => (
              <li key={e.id_empresa} className="flex items-center justify-between gap-3 px-3 py-3 text-sm">
                <span>{e.nome} <span className="text-texto-3">· {e.segmento}</span> {e.demonstracao ? <SeloDemonstracao /> : null}</span>
                <span className="text-xs text-texto-3">desde {dataBr(e.criada_em)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-borda p-5"><p className="mb-3 text-sm font-medium">Cadastrar outra empresa</p><FormNovaEmpresa /></div>
        </Cartao>
        <PrivacidadeConta podeExcluir={!u.demonstracao && u.papel !== "admin"} />
      </div>
    </>
  );
}
