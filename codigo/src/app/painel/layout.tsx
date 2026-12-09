import { CascaPainel } from "@/components/painel/casca";
import { empresaAtual } from "@/server/empresas";
import { exigirUsuario } from "@/server/sessao";

export default async function LayoutPainel({ children }: LayoutProps<"/painel">) {
  const u = await exigirUsuario();
  const { atual, todas } = await empresaAtual(u.id);
  return (
    <CascaPainel usuario={{ nome: u.nome, email: u.email, papel: u.papel, demonstracao: u.demonstracao }}
      empresas={todas.map((e) => ({ id: e.id_empresa, nome: e.nome, demonstracao: Boolean(e.demonstracao) }))}
      empresaAtual={atual?.id_empresa ?? null}>
      {children}
    </CascaPainel>
  );
}
