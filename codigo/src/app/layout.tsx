import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--fonte-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "SafeGuard PME: diagnóstico de segurança para pequenas empresas", template: "%s · SafeGuard PME" },
  description: "Descubra os riscos digitais da sua empresa e receba um plano de melhoria compatível com o seu orçamento.",
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { themeColor: "#060a13", colorScheme: "dark light" };

// Aplica o tema salvo antes da pintura, para não piscar. Roda com o nonce da CSP.
const SCRIPT_TEMA = `try{if(localStorage.getItem('sg-tema')==='claro')document.documentElement.classList.add('claro')}catch(e){}`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="pt-BR" className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
