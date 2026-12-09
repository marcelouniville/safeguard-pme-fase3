import { AbasAdmin } from "@/components/admin/abas";
import { CascaPainel } from "@/components/painel/casca";
import { empresaAtual } from "@/server/empresas";
import { exigirAdmin } from "@/server/sessao";

export const metadata = { title: { template: "%s · Administração · SafeGuard PME", default: "Administração · SafeGuard PME" } };

export default async function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  const u = await exigirAdmin();
  const { atual, todas } = await empresaAtual(u.id);
  return (
    <CascaPainel usuario={{ nome: u.nome, email: u.email, papel: u.papel, demonstracao: u.demonstracao }}
      empresas={todas.map((e) => ({ id: e.id_empresa, nome: e.nome, demonstracao: Boolean(e.demonstracao) }))} empresaAtual={atual?.id_empresa ?? null}>
      <AbasAdmin />
      {children}
    </CascaPainel>
  );
}
