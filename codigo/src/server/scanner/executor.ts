import { randomUUID } from "node:crypto";
import "server-only";
import { promises as dnsp } from "node:dns";
import { executar, um } from "../db";
import { registrarErro } from "../auditoria";
import { aceitaTlsAntigo, buscar, ErroBloqueio, requisitar, resolverSeguro, validarUrl, type Resposta } from "./rede";
import {
  pontuarSite, verificarCabecalhos, verificarConteudo, verificarCookies, verificarDominio, verificarExposicao,
  verificarHttps, verificarReputacao, type Achado, type DadosDns,
} from "./verificacoes";

// Fila em processo: no máximo 2 análises simultâneas; 60 s por análise.
const MAX_SIMULTANEAS = 2;
const TEMPO_TOTAL_MS = 60_000;

declare global {
   
  var __sgFila: { ativas: number; espera: number[]; iniciada: boolean } | undefined;
}
const fila = (globalThis.__sgFila ??= { ativas: 0, espera: [], iniciada: false });

/** Na subida do servidor, análises interrompidas por um reinício são marcadas como falha. */
async function limparInterrompidas() {
  if (fila.iniciada) return;
  fila.iniciada = true;
  await executar(
    "UPDATE analise_site SET status = 'falhou', erro = 'Análise interrompida por reinício do servidor.', concluida_em = NOW() WHERE status IN ('fila', 'executando') AND criada_em < NOW() - INTERVAL 5 MINUTE",
  ).catch(() => {});
}

export async function enfileirar(idAnalise: number): Promise<void> {
  await limparInterrompidas();
  fila.espera.push(idAnalise);
  bombear();
}

function bombear() {
  while (fila.ativas < MAX_SIMULTANEAS && fila.espera.length) {
    const id = fila.espera.shift()!;
    fila.ativas++;
    executarAnalise(id)
      .catch((e) => registrarErro("scanner", e))
      .finally(() => {
        fila.ativas--;
        bombear();
      });
  }
}

async function progresso(id: number, pct: number, etapa: string) {
  await executar("UPDATE analise_site SET progresso = ?, etapa = ? WHERE id_analise = ? AND status = 'executando'", [pct, etapa, id]);
}

const ETAPAS = [
  [5, "Validando o endereço"], [12, "Resolvendo o domínio"], [22, "Conectando ao site"], [38, "Verificando HTTPS e certificado"],
  [52, "Analisando cabeçalhos de segurança"], [62, "Analisando cookies"], [72, "Verificando exposição de informações e conteúdo"],
  [84, "Consultando registros de domínio e e-mail"], [93, "Consultando reputação"], [98, "Calculando o resultado"],
] as const;

async function comPrazo<T>(p: Promise<T>, ms: number): Promise<T | null> {
  let t: NodeJS.Timeout;
  return Promise.race([p.catch(() => null), new Promise<null>((r) => { t = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(t));
}

async function txt(nome: string): Promise<string[] | null> {
  try {
    return (await dnsp.resolveTxt(nome)).map((partes) => partes.join(""));
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    return code === "ENODATA" || code === "ENOTFOUND" ? [] : null;
  }
}

/** DNSSEC pelo DNS-over-HTTPS do Google (endereço fixo, não controlado pelo usuário). */
async function dnssecValidado(dominio: string, sinal: AbortSignal): Promise<boolean | null> {
  try {
    const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(dominio)}&type=SOA&do=1`, { signal: sinal });
    if (!r.ok) return null;
    const j = (await r.json()) as { Status: number; AD?: boolean };
    return j.Status === 0 ? Boolean(j.AD) : null;
  } catch {
    return null;
  }
}

async function coletarDns(host: string, sinal: AbortSignal): Promise<DadosDns> {
  const dominio = host.replace(/^www\./, "");
  const seletores = ["default", "google", "selector1", "selector2", "k1", "s1", "s2", "mail", "dkim"];
  const [spf, dmarc, dnssec, caa, ...dkims] = await Promise.all([
    txt(dominio), txt(`_dmarc.${dominio}`), dnssecValidado(dominio, sinal),
    dnsp.resolveCaa(dominio).then((r) => r.map((c) => JSON.stringify(c))).catch((e: NodeJS.ErrnoException) =>
      e.code === "ENODATA" || e.code === "ENOTFOUND" ? [] : null),
    ...seletores.map((s) => txt(`${s}._domainkey.${dominio}`)),
    txt(`sg-${randomUUID().slice(0, 12)}._domainkey.${dominio}`),
  ]);
  // Último item: seletor aleatório, para detectar registro curinga (*._domainkey).
  const chave = (r: string[] | null) => {
    const reg = (r ?? []).find((t) => /v=DKIM1|k=rsa|p=/i.test(t));
    if (!reg) return "ausente";
    const pub = /(?:^|;)\s*p=([^;]*)/i.exec(reg)?.[1]?.trim() ?? "";
    return pub ? "valida" : "revogada";
  };
  const estados = dkims.map(chave);
  const aleatorio = estados.pop()!;
  const falhou = dkims.every((r) => r === null);
  const dkim = falhou ? null : {
    validos: seletores.filter((_, i) => estados[i] === "valida"),
    revogados: seletores.filter((_, i) => estados[i] === "revogada"),
    curinga: aleatorio !== "ausente", curingaRevogado: aleatorio === "revogada",
  };
  return { dominio, spf, dmarc, dnssec, caa, dkim };
}

async function reputacao(url: string, sinal: AbortSignal) {
  const chave = process.env.SAFE_BROWSING_API_KEY;
  if (!chave) return { configurado: false as const };
  try {
    const r = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(chave)}`, {
      method: "POST", signal: sinal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: { clientId: "safeguard-pme", clientVersion: "1.0" },
        threatInfo: { threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
          platformTypes: ["ANY_PLATFORM"], threatEntryTypes: ["URL"], threatEntries: [{ url }] },
      }),
    });
    if (!r.ok) return { configurado: true as const, erro: `HTTP ${r.status}`, ameacas: [] };
    const j = (await r.json()) as { matches?: { threatType: string }[] };
    return { configurado: true as const, ameacas: [...new Set((j.matches ?? []).map((m) => m.threatType))] };
  } catch {
    return { configurado: true as const, erro: "sem resposta", ameacas: [] };
  }
}

async function executarAnalise(id: number): Promise<void> {
  const linha = await um<{ url: string; host: string }>("SELECT url, host FROM analise_site WHERE id_analise = ? AND status = 'fila'", [id]);
  if (!linha) return;
  await executar("UPDATE analise_site SET status = 'executando', iniciada_em = NOW(), progresso = 1, etapa = ? WHERE id_analise = ?", [ETAPAS[0][1], id]);
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), TEMPO_TOTAL_MS);
  const sinal = controle.signal;
  try {
    const { url, host } = validarUrl(linha.url);
    await progresso(id, ETAPAS[1][0], ETAPAS[1][1]);
    const { ip, familia, todos } = await resolverSeguro(host);

    await progresso(id, ETAPAS[2][0], ETAPAS[2][1]);
    const urlHttps = new URL(url);
    urlHttps.protocol = "https:";
    urlHttps.port = "";
    let principal: Resposta | null = null;
    let erroHttps: string | undefined;
    let saltos: { url: string; status: number; ip: string }[] = [];
    try {
      const c = await buscar(urlHttps, { sinal });
      principal = c.final;
      saltos = c.saltos;
    } catch (e) {
      if (e instanceof ErroBloqueio) throw e;
      erroHttps = e instanceof Error ? e.message : String(e);
    }
    const urlHttp = new URL(url);
    urlHttp.protocol = "http:";
    urlHttp.port = "";
    let respHttp: Resposta | null = null;
    let erroHttp: string | undefined;
    try {
      respHttp = await requisitar(urlHttp, ip, familia, { sinal });
    } catch (e) {
      erroHttp = e instanceof Error ? e.message : String(e);
    }
    let paginaHttp: Resposta | null = null;
    if (!principal && respHttp) {
      // Sem HTTPS: analisa a página servida por HTTP (seguindo redirecionamentos validados).
      try { paginaHttp = (await buscar(urlHttp, { sinal })).final; } catch { paginaHttp = respHttp; }
    }
    const pagina = principal ?? paginaHttp;
    if (!pagina) throw new ErroBloqueio("O site não respondeu por HTTPS nem por HTTP.");
    const finalEhHttps = pagina.url.startsWith("https://");

    await progresso(id, ETAPAS[3][0], ETAPAS[3][1]);
    const [tls10, tls11] = principal
      ? await Promise.all([comPrazo(aceitaTlsAntigo(host, ip, "TLSv1"), 7000), comPrazo(aceitaTlsAntigo(host, ip, "TLSv1.1"), 7000)])
      : [null, null];
    const achados: Achado[] = verificarHttps({
      https: principal, erroHttps, http: respHttp ? { status: respHttp.status, location: respHttp.headers.location } : null, erroHttp,
      tls10, tls11,
    });

    await progresso(id, ETAPAS[4][0], ETAPAS[4][1]);
    achados.push(...verificarCabecalhos(pagina));
    await progresso(id, ETAPAS[5][0], ETAPAS[5][1]);
    achados.push(...verificarCookies(pagina, finalEhHttps));

    await progresso(id, ETAPAS[6][0], ETAPAS[6][1]);
    const base = new URL(pagina.url);
    const [secTxt, cors] = await Promise.all([
      comPrazo(buscar(new URL("/.well-known/security.txt", base), { sinal }).then((c) => c.final.status === 200 && /contact:/i.test(c.final.corpo)), 10_000),
      comPrazo(
        (async () => {
          const { ip: ipf, familia: ff } = await resolverSeguro(base.hostname);
          const r = await requisitar(base, ipf, ff, { metodo: "GET", headers: { Origin: "https://verificacao.safeguard.invalid" }, sinal });
          return { acao: r.headers["access-control-allow-origin"] ?? null, credenciais: (r.headers["access-control-allow-credentials"] ?? "") === "true" };
        })(), 10_000),
    ]);
    achados.push(...verificarExposicao(pagina, secTxt), ...verificarConteudo(pagina, finalEhHttps, cors));

    await progresso(id, ETAPAS[7][0], ETAPAS[7][1]);
    achados.push(...verificarDominio(await coletarDns(host, sinal)));
    await progresso(id, ETAPAS[8][0], ETAPAS[8][1]);
    achados.push(...verificarReputacao(await reputacao(pagina.url, sinal)));

    await progresso(id, ETAPAS[9][0], ETAPAS[9][1]);
    const resumo = pontuarSite(achados);
    for (const a of achados) {
      await executar(
        `INSERT INTO verificacao_site (id_analise, grupo, codigo, titulo, resultado, confirmado, peso, explicacao, impacto, recomendacao, responsavel, evidencia)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, a.grupo, a.codigo, a.titulo, a.resultado, a.confirmado, a.peso, a.explicacao.slice(0, 1000), a.impacto?.slice(0, 1000) ?? null,
          a.recomendacao?.slice(0, 1000) ?? null, a.responsavel ?? null, JSON.stringify(a.evidencia)]);
    }
    await executar(
      `UPDATE analise_site SET status = 'concluida', progresso = 100, etapa = 'Concluída', concluida_em = NOW(), pontuacao = ?, nivel_risco = ?, resumo = ?
        WHERE id_analise = ?`,
      [resumo.pontuacao, resumo.nivel, JSON.stringify({ ...resumo, urlFinal: pagina.url, saltos, ips: todos, statusFinal: pagina.status, truncado: pagina.truncado }), id]);
  } catch (e) {
    const amigavel = e instanceof ErroBloqueio ? e.message
      : sinal.aborted ? "A análise passou do tempo máximo de 60 segundos." : "Não foi possível concluir a análise do site.";
    if (!(e instanceof ErroBloqueio)) await registrarErro("scanner", e);
    await executar("UPDATE analise_site SET status = 'falhou', erro = ?, concluida_em = NOW() WHERE id_analise = ? AND status = 'executando'", [amigavel.slice(0, 300), id]);
  } finally {
    clearTimeout(limite);
  }
}
