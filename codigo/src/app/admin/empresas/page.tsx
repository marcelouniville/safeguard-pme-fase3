import { TabelaEmpresas } from "@/components/admin/empresas";
import { CabecalhoPagina } from "@/components/ui";
import { consultar } from "@/server/db";

export const metadata = { title: "Empresas" };

export default async function AdminEmpresas() {
  const linhas = await consultar<{ id_empresa: number; segmento: string; numero_colaboradores: number; demonstracao: number; criada_em: Date; diagnosticos: number }>(
    `SELECT e.id_empresa, e.segmento, e.numero_colaboradores, e.demonstracao, e.criada_em,
            (SELECT COUNT(*) FROM diagnostico d WHERE d.id_empresa = e.id_empresa) AS diagnosticos
       FROM empresa e ORDER BY e.criada_em DESC LIMIT 300`);
  return (
    <>
      <CabecalhoPagina titulo="Empresas" descricao="A lista mostra só dados não identificáveis. O acesso aos dados de uma empresa exige motivo e é auditado (LGPD: necessidade e prestação de contas)." />
      <TabelaEmpresas linhas={linhas.map((e) => ({ id: e.id_empresa, segmento: e.segmento, colaboradores: e.numero_colaboradores, diagnosticos: Number(e.diagnosticos), criada: new Date(e.criada_em).toISOString(), demonstracao: Boolean(e.demonstracao) }))} />
    </>
  );
}
