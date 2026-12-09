"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ABAS = [
  { href: "/admin", rotulo: "Métricas" }, { href: "/admin/usuarios", rotulo: "Usuários e permissões" },
  { href: "/admin/empresas", rotulo: "Empresas" }, { href: "/admin/regras", rotulo: "Regras e pesos" },
  { href: "/admin/configuracoes", rotulo: "Funcionalidades e integrações" }, { href: "/admin/registros", rotulo: "Auditoria e erros" },
];

export function AbasAdmin() {
  const atual = usePathname();
  return (
    <nav aria-label="Seções da administração" className="mb-6 flex gap-1 overflow-x-auto border-b border-borda [scrollbar-width:none]">
      {ABAS.map((a) => {
        const ativa = a.href === "/admin" ? atual === a.href : atual.startsWith(a.href);
        return (
          <Link key={a.href} href={a.href} aria-current={ativa ? "page" : undefined}
            className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition", ativa ? "border-primaria font-medium text-texto" : "border-transparent text-texto-2 hover:text-texto")}>
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
