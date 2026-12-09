import { NextResponse, type NextRequest } from "next/server";

// Cabeçalhos de segurança e CSP com nonce em todas as páginas. A autenticação de verdade é
// conferida em cada página e rota (o proxy só faz o redirecionamento otimista).

const COOKIE = process.env.NODE_ENV === "production" ? "__Host-sg_sessao" : "sg_sessao";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Recharts e motion aplicam estilos inline em atributos; o nonce cobre as tags <style>.
    `style-src 'self' 'unsafe-inline'`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  const protegida = request.nextUrl.pathname.startsWith("/painel") || request.nextUrl.pathname.startsWith("/admin");
  if (protegida && !request.cookies.has(COOKIE)) {
    const url = request.nextUrl.clone();
    // Acesso livre (padrão): entra direto na conta de demonstração. ACESSO_LIVRE=false volta a exigir login.
    url.pathname = process.env.ACESSO_LIVRE !== "false" ? "/api/auth/demo" : "/entrar";
    url.search = `?volta=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }

  const reqHeaders = new Headers(request.headers);
  reqHeaders.set("x-nonce", nonce);
  reqHeaders.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers: reqHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  if (!dev) res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if (protegida) res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
