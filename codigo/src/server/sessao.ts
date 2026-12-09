import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { executar, um } from "./db";
import { sha256, tokenAleatorio } from "./seguranca/cripto";

// Sessão opaca: o cookie guarda um token aleatório; o banco guarda só o SHA-256 dele.
export const COOKIE_SESSAO = process.env.NODE_ENV === "production" ? "__Host-sg_sessao" : "sg_sessao";
const DURACAO_MS = 12 * 3_600_000; // validade absoluta
const OCIOSA_MS = 2 * 3_600_000; // encerra após 2 h sem uso
const DURACAO_2FA_MS = 10 * 60_000; // tempo para digitar o código do 2FA

/** Sem tela de login: quem chega entra direto na conta de demonstração. Desligue com ACESSO_LIVRE=false. */
export const acessoLivre = process.env.ACESSO_LIVRE !== "false";

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  papel: "usuario" | "admin";
  totpAtivo: boolean;
  demonstracao: boolean;
  segundoFatorOk: boolean;
  idSessao: number;
}

export async function infoCliente(): Promise<{ ip: string | null; agente: string | null }> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || null;
  return { ip: ip?.slice(0, 45) ?? null, agente: h.get("user-agent")?.slice(0, 200) ?? null };
}

export async function criarSessao(idConta: number, segundoFatorOk: boolean): Promise<void> {
  const token = tokenAleatorio(32);
  const { ip, agente } = await infoCliente();
  const validade = segundoFatorOk ? DURACAO_MS : DURACAO_2FA_MS;
  await executar(
    "INSERT INTO sessao (id_conta, token_hash, segundo_fator_ok, expira_em, ip, agente) VALUES (?, ?, ?, ?, ?, ?)",
    [idConta, sha256(token), segundoFatorOk, new Date(Date.now() + validade), ip, agente]);
  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: validade / 1000,
  });
}

/** Troca a sessão parcial (aguardando 2FA) por uma completa, com token novo. */
export async function promoverSessao(u: Usuario): Promise<void> {
  await executar("DELETE FROM sessao WHERE id_sessao = ?", [u.idSessao]);
  await criarSessao(u.id, true);
}

export async function encerrarSessao(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE_SESSAO)?.value;
  if (token) await executar("DELETE FROM sessao WHERE token_hash = ?", [sha256(token)]);
  jar.delete(COOKIE_SESSAO);
}

export async function encerrarOutrasSessoes(idConta: number, manter?: number): Promise<void> {
  await executar("DELETE FROM sessao WHERE id_conta = ? AND id_sessao <> ?", [idConta, manter ?? 0]);
}

/** Sessão atual, inclusive parcial (sem 2FA). Memorizada por requisição. */
export const sessaoAtual = cache(async (): Promise<Usuario | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token || token.length > 100) return null;
  const s = await um<{
    id_sessao: number; id_conta: number; segundo_fator_ok: number; ultimo_uso: Date; nome: string; email: string;
    papel: "usuario" | "admin"; totp_ativo: number; demonstracao: number;
  }>(
    `SELECT s.id_sessao, s.id_conta, s.segundo_fator_ok, s.ultimo_uso, c.nome, c.email, c.papel, c.totp_ativo, c.demonstracao
       FROM sessao s JOIN conta c ON c.id_conta = s.id_conta
      WHERE s.token_hash = ? AND s.expira_em > NOW() AND c.ativo = TRUE`, [sha256(token)]);
  if (!s) return null;
  if (Date.now() - new Date(s.ultimo_uso).getTime() > OCIOSA_MS) {
    await executar("DELETE FROM sessao WHERE id_sessao = ?", [s.id_sessao]);
    return null;
  }
  if (Date.now() - new Date(s.ultimo_uso).getTime() > 60_000) {
    await executar("UPDATE sessao SET ultimo_uso = NOW() WHERE id_sessao = ?", [s.id_sessao]);
  }
  return {
    id: s.id_conta, nome: s.nome, email: s.email, papel: s.papel, totpAtivo: Boolean(s.totp_ativo),
    demonstracao: Boolean(s.demonstracao), segundoFatorOk: Boolean(s.segundo_fator_ok), idSessao: s.id_sessao,
  };
});

/** Usuário autenticado por completo (senha + 2FA quando ativo), ou null. */
export async function usuarioAtual(): Promise<Usuario | null> {
  const u = await sessaoAtual();
  return u && u.segundoFatorOk ? u : null;
}

/** Para páginas: redireciona para o login quando não há sessão completa. */
export async function exigirUsuario(): Promise<Usuario> {
  const u = await sessaoAtual();
  if (!u) redirect(acessoLivre ? "/api/auth/demo" : "/entrar");
  if (!u.segundoFatorOk) redirect("/entrar/verificacao");
  return u;
}

export async function exigirAdmin(): Promise<Usuario> {
  const u = await exigirUsuario();
  if (u.papel !== "admin") redirect("/painel");
  return u;
}
