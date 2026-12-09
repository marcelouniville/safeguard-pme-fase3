import Link from "next/link";
import { redirect } from "next/navigation";
import { CascaAuth } from "@/components/auth/casca";
import { FormEntrar } from "@/components/auth/formularios";
import { usuarioAtual } from "@/server/sessao";

export const metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  if (await usuarioAtual()) redirect("/painel");
  const { volta } = await searchParams;
  return (
    <CascaAuth titulo="Entrar na sua conta" descricao="Acesse diagnósticos, análises e o plano de ação da sua empresa."
      rodape={<>Ainda não tem conta? <Link href="/cadastro" className="text-primaria hover:underline">Criar conta gratuita</Link></>}>
      <FormEntrar volta={typeof volta === "string" ? volta : undefined} />
    </CascaAuth>
  );
}
