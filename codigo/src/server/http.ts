import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { registrarErro } from "./auditoria";
import { limitar } from "./seguranca/limite";
import { infoCliente, sessaoAtual, type Usuario } from "./sessao";

export class ErroHttp extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const erro = (status: number, mensagem: string, extra?: Record<string, unknown>) =>
  NextResponse.json({ erro: mensagem, ...extra }, { status, headers: { "Cache-Control": "no-store" } });

export const ok = (dados: unknown, status = 200) =>
  NextResponse.json(dados, { status, headers: { "Cache-Control": "no-store" } });

/** CSRF: requisição que altera dados precisa vir da própria origem da aplicação. */
export function origemValida(req: NextRequest): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return true;
  const origem = req.headers.get("origin");
  const permitidas = new Set([req.nextUrl.origin]);
  if (process.env.APP_URL) permitidas.add(new URL(process.env.APP_URL).origin);
  if (origem) return permitidas.has(origem);
  // Sem Origin: aceita só com Sec-Fetch-Site same-origin (navegadores modernos sempre mandam um dos dois).
  return req.headers.get("sec-fetch-site") === "same-origin";
}

interface Opcoes<S extends z.ZodType | undefined> {
  /** "nenhuma" = público; "parcial" = senha ok aguardando 2FA; "usuario"; "admin". */
  auth?: "nenhuma" | "parcial" | "usuario" | "admin";
  corpo?: S;
  limite?: { chave: string; maximo: number; janelaMs: number; porIp?: boolean };
  tamanhoMax?: number;
}

type Ctx<S> = { req: NextRequest; usuario: Usuario | null; corpo: S extends z.ZodType ? z.infer<S> : undefined; ip: string | null };

/** Envoltório comum das rotas: CSRF, autenticação, limite, validação e erro genérico. */
export function rota<S extends z.ZodType | undefined = undefined>(
  opcoes: Opcoes<S>, fn: (ctx: Ctx<S>) => Promise<Response>,
) {
  return async (req: NextRequest): Promise<Response> => {
    try {
      if (!origemValida(req)) return erro(403, "Origem da requisição não permitida.");
      const { ip } = await infoCliente();
      const nivel = opcoes.auth ?? "usuario";
      const sessao = nivel === "nenhuma" ? await sessaoAtual() : await sessaoAtual();
      let usuario: Usuario | null = sessao;
      if (nivel === "parcial" && !sessao) return erro(401, "Sessão expirada. Entre novamente.");
      if (nivel === "usuario" || nivel === "admin") {
        if (!sessao || !sessao.segundoFatorOk) return erro(401, "Faça login para continuar.");
        if (nivel === "admin" && sessao.papel !== "admin") return erro(403, "Acesso restrito a administradores.");
      }
      if (nivel === "nenhuma" && sessao && !sessao.segundoFatorOk) usuario = null;

      if (opcoes.limite) {
        const alvo = opcoes.limite.porIp || !usuario ? `ip:${ip ?? "?"}` : `conta:${usuario.id}`;
        const r = limitar(`${opcoes.limite.chave}:${alvo}`, opcoes.limite.maximo, opcoes.limite.janelaMs);
        if (!r.permitido) {
          return NextResponse.json({ erro: `Muitas tentativas. Tente novamente em ${r.tenteEmSegundos} segundos.` },
            { status: 429, headers: { "Retry-After": String(r.tenteEmSegundos) } });
        }
      }

      let corpo: unknown = undefined;
      if (opcoes.corpo) {
        const texto = await req.text();
        if (texto.length > (opcoes.tamanhoMax ?? 64_000)) return erro(413, "Requisição grande demais.");
        let bruto: unknown;
        try {
          bruto = texto ? JSON.parse(texto) : {};
        } catch {
          return erro(400, "JSON inválido.");
        }
        const v = opcoes.corpo.safeParse(bruto);
        if (!v.success) {
          return erro(422, v.error.issues[0]?.message ?? "Dados inválidos.", {
            campos: Object.fromEntries(v.error.issues.map((i) => [i.path.join("."), i.message])),
          });
        }
        corpo = v.data;
      }
      return await fn({ req, usuario, corpo: corpo as Ctx<S>["corpo"], ip });
    } catch (e) {
      if (e instanceof ErroHttp) return erro(e.status, e.message, (e as ErroHttp & { campos?: unknown }).campos ? { campos: (e as ErroHttp & { campos?: unknown }).campos } : undefined);
      const msgBanco = (e as { sqlState?: string; message?: string })?.sqlState === "45000" ? (e as Error).message : null;
      if (msgBanco) return erro(409, msgBanco); // regra de negócio do banco (mensagem escrita para o usuário)
      await registrarErro(`${req.method} ${req.nextUrl.pathname}`, e);
      return erro(500, "Não foi possível concluir a operação. Tente novamente em instantes.");
    }
  };
}

export function idDaRota(req: NextRequest, posicaoDoFim = 0): number {
  const partes = req.nextUrl.pathname.split("/").filter(Boolean);
  const n = Number(partes[partes.length - 1 - posicaoDoFim]);
  if (!Number.isInteger(n) || n <= 0) throw new ErroHttp(404, "Registro não encontrado.");
  return n;
}
