// Acesso de rede do analisador, com proteção contra SSRF:
//  - só http/https, portas 80/443, sem usuário/senha na URL e sem IP literal;
//  - o nome é resolvido e TODOS os endereços precisam ser públicos (IPv4 e IPv6);
//  - a conexão é presa ao IP já validado (lookup próprio), o que impede DNS rebinding
//    entre a validação e a conexão;
//  - redirecionamentos são seguidos manualmente (máx. 5), revalidando cada salto;
//  - limites de tamanho (1,5 MB) e tempo (10 s por requisição).
import { BlockList, isIP } from "node:net";
import { promises as dnsp } from "node:dns";
import http from "node:http";
import https from "node:https";
import tls from "node:tls";

export class ErroBloqueio extends Error {}

const BLOQUEADOS = new BlockList();
const v4 = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const;
for (const [rede, prefixo] of v4) BLOQUEADOS.addSubnet(rede, prefixo, "ipv4");
const v6 = [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64],
  ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
] as const;
for (const [rede, prefixo] of v6) BLOQUEADOS.addSubnet(rede, prefixo, "ipv6");

/** Endereço que não pode ser acessado (privado, reservado, loopback, multicast, documentação...). */
export function ipBloqueado(ip: string): boolean {
  const tipo = isIP(ip);
  if (tipo === 4) return BLOQUEADOS.check(ip, "ipv4");
  if (tipo === 6) {
    const mapeado = ip.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    // IPv4 mapeado em IPv6 nunca é necessário aqui. (Ele fica fora do BlockList porque o Node
    // aplica uma regra ::ffff:0:0/96 também aos endereços IPv4, o que bloquearia tudo.)
    if (mapeado || /^::ffff:/i.test(ip)) return true;
    return BLOQUEADOS.check(ip, "ipv6");
  }
  return true;
}

const SUFIXOS_INTERNOS = [".local", ".localhost", ".internal", ".intranet", ".lan", ".home", ".corp", ".home.arpa", ".test", ".invalid", ".example"];

export interface UrlValidada {
  url: URL;
  host: string;
}

/** Normaliza e valida o endereço digitado. Não acessa a rede. */
export function validarUrl(entrada: string): UrlValidada {
  let texto = entrada.trim();
  if (texto.length === 0 || texto.length > 2048) throw new ErroBloqueio("Informe um endereço de até 2048 caracteres.");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(texto)) texto = "https://" + texto;
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    throw new ErroBloqueio("Endereço inválido.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new ErroBloqueio("Só endereços http e https podem ser analisados.");
  if (url.username || url.password) throw new ErroBloqueio("O endereço não pode conter usuário ou senha.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new ErroBloqueio("Só as portas padrão (80 e 443) são analisadas.");
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (isIP(host.replace(/^\[|\]$/g, ""))) throw new ErroBloqueio("Informe o nome do site (domínio), não um endereço IP.");
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(host)) {
    throw new ErroBloqueio("Domínio inválido.");
  }
  if (host === "localhost" || SUFIXOS_INTERNOS.some((s) => host.endsWith(s))) throw new ErroBloqueio("Endereços internos não podem ser analisados.");
  url.hostname = host;
  url.hash = "";
  return { url, host };
}

export type Resolvedor = (host: string) => Promise<{ address: string; family: number }[]>;
const resolvedorPadrao: Resolvedor = (host) => dnsp.lookup(host, { all: true, verbatim: true });

/** Resolve e exige que todos os endereços sejam públicos. Devolve o endereço a usar. */
export async function resolverSeguro(host: string, resolver: Resolvedor = resolvedorPadrao): Promise<{ ip: string; familia: 4 | 6; todos: string[] }> {
  let enderecos: { address: string; family: number }[];
  try {
    enderecos = await resolver(host);
  } catch {
    throw new ErroBloqueio("O domínio não foi encontrado (DNS).");
  }
  if (enderecos.length === 0) throw new ErroBloqueio("O domínio não tem endereço.");
  const bloqueado = enderecos.find((e) => ipBloqueado(e.address));
  if (bloqueado) throw new ErroBloqueio("O domínio aponta para um endereço interno ou reservado e não pode ser analisado.");
  const v4 = enderecos.find((e) => e.family === 4) ?? enderecos[0];
  return { ip: v4.address, familia: v4.family === 6 ? 6 : 4, todos: enderecos.map((e) => e.address) };
}

export interface Resposta {
  url: string;
  status: number;
  headers: Record<string, string>;
  setCookies: string[];
  corpo: string;
  truncado: boolean;
  ip: string;
  tls?: { protocolo: string | null; autorizado: boolean; erro?: string; certificado?: InfoCertificado };
}

export interface InfoCertificado {
  emitidoPara: string;
  emissor: string;
  validoDe: string;
  validoAte: string;
  diasRestantes: number;
  nomes: string[];
}

export const LIMITES = { bytes: 1_500_000, tempoMs: 10_000, redirecionamentos: 5 } as const;
const AGENTE = "SafeGuardPME-Analisador/1.0 (verificacao passiva autorizada pelo responsavel do dominio)";

function infoCert(c: tls.PeerCertificate): InfoCertificado | undefined {
  if (!c || !c.valid_to) return undefined;
  const nomes = (c.subjectaltname ?? "").split(",").map((s) => s.trim().replace(/^DNS:/, "")).filter(Boolean);
  const ate = new Date(c.valid_to);
  const cn = (v: unknown) => (Array.isArray(v) ? v.join(", ") : String(v ?? ""));
  return {
    emitidoPara: cn(c.subject?.CN), emissor: cn(c.issuer?.O ?? c.issuer?.CN), validoDe: new Date(c.valid_from).toISOString(),
    validoAte: ate.toISOString(), diasRestantes: Math.floor((ate.getTime() - Date.now()) / 86_400_000), nomes,
  };
}

/** Uma requisição presa a um IP já validado. Não segue redirecionamentos. */
export function requisitar(
  url: URL, ip: string, familia: 4 | 6, opcoes: { metodo?: "GET" | "HEAD"; headers?: Record<string, string>; sinal?: AbortSignal } = {},
): Promise<Resposta> {
  return new Promise((resolve, reject) => {
    const modulo = url.protocol === "https:" ? https : http;
    const req = modulo.request(
      {
        protocol: url.protocol, hostname: url.hostname, port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: url.pathname + url.search, method: opcoes.metodo ?? "GET", agent: false, servername: url.hostname,
        // Aceita certificado inválido para poder REPORTAR o problema; a validade vem de socket.authorized.
        rejectUnauthorized: false,
        // Node 20+ pede { all: true } (autoSelectFamily) e espera uma lista; versões antigas, um endereço.
        lookup: (_h: string, o: { all?: boolean } | number | undefined, cb: (e: Error | null, a: string | { address: string; family: number }[], f?: number) => void) =>
          typeof o === "object" && o?.all ? cb(null, [{ address: ip, family: familia }]) : cb(null, ip, familia),
        headers: { "User-Agent": AGENTE, Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "Accept-Encoding": "identity", ...opcoes.headers },
        signal: opcoes.sinal, timeout: LIMITES.tempoMs,
      },
      (res) => {
        const sock = res.socket as tls.TLSSocket;
        const infoTls = url.protocol === "https:" && typeof sock.getPeerCertificate === "function"
          ? { protocolo: sock.getProtocol?.() ?? null, autorizado: sock.authorized, erro: sock.authorizationError ? String(sock.authorizationError) : undefined,
              certificado: infoCert(sock.getPeerCertificate()) }
          : undefined;
        const partes: Buffer[] = [];
        let total = 0;
        let truncado = false;
        const tipo = String(res.headers["content-type"] ?? "");
        const textual = /text|html|json|xml|javascript/i.test(tipo) || tipo === "";
        res.on("data", (b: Buffer) => {
          if (!textual || truncado) return;
          total += b.length;
          if (total > LIMITES.bytes) {
            truncado = true;
            partes.push(b.subarray(0, Math.max(0, b.length - (total - LIMITES.bytes))));
            res.destroy();
            finalizar();
          } else partes.push(b);
        });
        let feito = false;
        const finalizar = () => {
          if (feito) return;
          feito = true;
          const headers: Record<string, string> = {};
          for (const [k, v] of Object.entries(res.headers)) if (k !== "set-cookie" && v !== undefined) headers[k] = Array.isArray(v) ? v.join(", ") : String(v);
          resolve({
            url: url.toString(), status: res.statusCode ?? 0, headers, setCookies: res.headers["set-cookie"] ?? [],
            corpo: Buffer.concat(partes).toString("utf8"), truncado, ip, tls: infoTls,
          });
        };
        res.on("end", finalizar);
        res.on("close", finalizar);
        res.on("error", (e) => (feito ? undefined : reject(e)));
      },
    );
    req.on("timeout", () => req.destroy(new Error("Tempo esgotado ao conectar ao site.")));
    req.on("error", reject);
    req.end();
  });
}

export interface Cadeia {
  final: Resposta;
  saltos: { url: string; status: number; ip: string }[];
}

/** GET com redirecionamentos manuais: cada destino é validado e resolvido de novo. */
export async function buscar(
  inicial: URL, opcoes: { headers?: Record<string, string>; sinal?: AbortSignal; resolver?: Resolvedor } = {},
): Promise<Cadeia> {
  let atual = inicial;
  const saltos: Cadeia["saltos"] = [];
  for (let i = 0; i <= LIMITES.redirecionamentos; i++) {
    const { url } = validarUrl(atual.toString());
    const { ip, familia } = await resolverSeguro(url.hostname, opcoes.resolver);
    const r = await requisitar(url, ip, familia, { headers: opcoes.headers, sinal: opcoes.sinal });
    saltos.push({ url: url.toString(), status: r.status, ip });
    const destino = r.headers.location;
    if (r.status >= 300 && r.status < 400 && destino) {
      if (i === LIMITES.redirecionamentos) throw new ErroBloqueio("Redirecionamentos demais (mais de 5).");
      atual = new URL(destino, url);
      continue;
    }
    return { final: r, saltos };
  }
  throw new ErroBloqueio("Redirecionamentos demais (mais de 5).");
}

/** Tenta um handshake limitado a uma versão antiga do TLS, sem enviar requisição HTTP. */
export function aceitaTlsAntigo(host: string, ip: string, versao: "TLSv1" | "TLSv1.1"): Promise<boolean | null> {
  return new Promise((resolve) => {
    let sock: tls.TLSSocket;
    try {
      sock = tls.connect({
        host: ip, port: 443, servername: host, minVersion: versao, maxVersion: versao, rejectUnauthorized: false,
        ciphers: "DEFAULT@SECLEVEL=0", timeout: 6000,
      });
    } catch {
      resolve(null); // o OpenSSL local não consegue nem tentar: não verificado
      return;
    }
    sock.once("secureConnect", () => { sock.destroy(); resolve(true); });
    sock.once("error", (e: NodeJS.ErrnoException) => {
      const msg = `${e.code ?? ""} ${e.message ?? ""}`;
      // O próprio cliente não oferece a versão (OpenSSL local sem suporte): não dá para concluir nada.
      if (/NO_PROTOCOLS|no protocols available|NO_SUITABLE|no ciphers/i.test(msg)) return resolve(null);
      // Erro de protocolo = o servidor recusou a versão. Outros erros = não foi possível testar.
      resolve(/protocol|version|handshake|alert|wrong/i.test(msg) ? false : null);
    });
    sock.once("timeout", () => { sock.destroy(); resolve(null); });
  });
}
