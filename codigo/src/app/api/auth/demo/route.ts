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
  let conta: { id_conta: number } | null;
  try {
    conta = await um<{ id_conta: number }>(
      "SELECT id_conta FROM conta WHERE demonstracao = TRUE AND ativo = TRUE AND papel = 'usuario' AND totp_ativo = FALSE ORDER BY id_conta LIMIT 1");
  } catch (e) {
    console.error("[acesso livre] banco indisponível:", e instanceof Error ? e.message : e);
    return aviso("Banco de dados não conectado",
      "A aplicação não conseguiu acessar o MySQL. Confira se o MySQL 8.4 está ligado, se o arquivo .env tem DB_HOST, DB_PORT, DB_USER, DB_PASSWORD e DB_NAME corretos e se o banco foi criado com <code>npm run db:reset</code>. O passo a passo está no README.");
  }
  if (!conta) {
    return aviso("Conta de demonstração não encontrada",
      "O banco está conectado, mas sem a carga inicial. Rode <code>npm run db:reset</code> e recarregue a página.");
  }
  await criarSessao(conta.id_conta, true);
  await executar("UPDATE conta SET ultimo_acesso = NOW() WHERE id_conta = ?", [conta.id_conta]);
  await auditar({ ator: conta.id_conta, acao: "login", ip: (await infoCliente()).ip });
  return NextResponse.redirect(new URL(destino, request.url));
}

function aviso(titulo: string, texto: string) {
  const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${titulo}</title>
<body style="font-family:system-ui,sans-serif;max-width:560px;margin:15vh auto;padding:0 24px;line-height:1.6;color:#12253b">
<h1 style="font-size:22px">${titulo}</h1><p>${texto}</p><p><a href="/">Voltar ao início</a></p></body></html>`;
  return new NextResponse(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
