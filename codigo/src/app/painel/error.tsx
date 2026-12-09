"use client";
import { AlertTriangle } from "lucide-react";
import { Botao, EstadoVazio } from "@/components/ui";

export default function ErroPainel({ reset }: { error: Error; reset: () => void }) {
  return (
    <EstadoVazio icone={AlertTriangle} titulo="Não foi possível carregar esta página"
      descricao="Pode ser uma instabilidade momentânea ou o banco de dados indisponível. O erro foi registrado."
      acao={<Botao onClick={reset} variante="secundaria">Tentar novamente</Botao>} />
  );
}
