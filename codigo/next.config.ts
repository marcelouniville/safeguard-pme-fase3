import type { NextConfig } from "next";

// cacheComponents fica desligado: todas as telas são por usuário e a CSP com nonce
// exige renderização dinâmica (o guia de CSP do Next diz que PPR é incompatível com nonce).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // O proxy cobre as páginas; as rotas /api recebem aqui os mesmos cabeçalhos e nunca vão para cache.
  async headers() {
    return [{
      source: "/api/:caminho*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Cache-Control", value: "no-store" },
        { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
      ],
    }, {
      // CSP fechada para respostas JSON; o PDF fica de fora para o visualizador do navegador abrir.
      source: "/api/:caminho((?!relatorios/).*)",
      headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" }],
    }];
  },
  serverExternalPackages: ["mysql2", "@node-rs/argon2", "@react-pdf/renderer"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
