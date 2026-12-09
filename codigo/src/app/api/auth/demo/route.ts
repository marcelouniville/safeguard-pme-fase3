import { NextResponse, type NextRequest } from "next/server";
import { auditar } from "@/server/auditoria";
import { executar, um } from "@/server/db";
import { acessoLivre, criarSessao, infoCliente } from "@/server/sessao";

// Acesso livre: entra direto na conta de demonstração, sem tela de login.
// Só funciona com ACESSO_LIVRE ligado e só na conta marcada como demonstração (papel usuário, sem 2FA).
export async function GET(request: NextRequest) {
  const volta = request.nextUrl.searchParams.get("volta") ?? "/painel";
  const destino = volta.startsWith("/") && !volta.startsWith("//") && !volta.startsWith("/api/") ? volta : "/painel";
  if (!acessoLivre) return NextResponse.redirect(new URL("/entrar", request.url));
  const conta = await um<{ id_conta: number }>(
    "SELECT id_conta FROM conta WHERE demonstracao = TRUE AND ativo = TRUE AND papel = 'usuario' AND totp_ativo = FALSE ORDER BY id_conta LIMIT 1");
  if (!conta) return NextResponse.redirect(new URL("/entrar", request.url));
  await criarSessao(conta.id_conta, true);
  await executar("UPDATE conta SET ultimo_acesso = NOW() WHERE id_conta = ?", [conta.id_conta]);
  await auditar({ ator: conta.id_conta, acao: "login", ip: (await infoCliente()).ip });
  return NextResponse.redirect(new URL(destino, request.url));
}
