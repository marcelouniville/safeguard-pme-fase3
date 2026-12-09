import { redirect } from "next/navigation";
import { CascaAuth } from "@/components/auth/casca";
import { FormVerificacao } from "@/components/auth/formularios";
import { sessaoAtual } from "@/server/sessao";

export const metadata = { title: "Verificação em duas etapas" };

export default async function Verificacao() {
  const s = await sessaoAtual();
  if (!s) redirect("/entrar");
  if (s.segundoFatorOk) redirect("/painel");
  return (
    <CascaAuth titulo="Verificação em duas etapas" descricao="Digite o código gerado pelo aplicativo autenticador.">
      <FormVerificacao />
    </CascaAuth>
  );
}
