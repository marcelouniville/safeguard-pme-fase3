import { Chat } from "@/components/assistente/chat";
import { CabecalhoPagina } from "@/components/ui";
import { iaConfigurada } from "@/server/assistente";
import { ultimoConcluido } from "@/server/diagnosticos";
import { empresaAtual } from "@/server/empresas";
import { exigirUsuario } from "@/server/sessao";

export const metadata = { title: "Assistente inteligente" };

export default async function Assistente() {
  const u = await exigirUsuario();
  const { atual } = await empresaAtual(u.id);
  const temDiagnostico = atual ? Boolean(await ultimoConcluido(atual.id_empresa, u.id)) : false;
  return (
    <>
      <CabecalhoPagina titulo="Assistente inteligente" descricao="Tire dúvidas sobre os resultados, as prioridades e os termos técnicos." />
      <Chat iaAtiva={await iaConfigurada()} temDiagnostico={temDiagnostico} />
    </>
  );
}
