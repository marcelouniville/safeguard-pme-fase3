import { BotaoLink, EstadoVazio } from "@/components/ui";
import { SearchX } from "lucide-react";

export default function NaoEncontrado() {
  return (
    <div className="grid min-h-screen place-items-center px-5">
      <EstadoVazio icone={SearchX} titulo="Página não encontrada" descricao="O endereço não existe ou você não tem acesso a ele."
        acao={<BotaoLink href="/">Voltar ao início</BotaoLink>} />
    </div>
  );
}
