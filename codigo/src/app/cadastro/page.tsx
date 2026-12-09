import Link from "next/link";
import { redirect } from "next/navigation";
import { CascaAuth } from "@/components/auth/casca";
import { FormCadastro } from "@/components/auth/formularios";
import { lerConfig } from "@/server/config";
import { usuarioAtual } from "@/server/sessao";

export const metadata = { title: "Criar conta" };

export default async function Cadastro() {
  if (await usuarioAtual()) redirect("/painel");
  return (
    <CascaAuth titulo="Criar conta" descricao="Gratuito. Não pedimos dados de pagamento nem informações confidenciais."
      rodape={<>Já tem conta? <Link href="/entrar" className="text-primaria hover:underline">Entrar</Link></>}>
      {(await lerConfig()).cadastro_aberto ? <FormCadastro /> : <p className="rounded-xl bg-fundo-2 p-4 text-sm text-texto-2">Novos cadastros estão temporariamente fechados pelo administrador.</p>}
    </CascaAuth>
  );
}
