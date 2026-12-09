import { describe, expect, it } from "vitest";
import { ErroBloqueio, ipBloqueado, resolverSeguro, validarUrl, type Resposta } from "@/server/scanner/rede";
import { pontuarSite, verificarCabecalhos, verificarConteudo, verificarCookies, verificarDominio, verificarHttps, verificarReputacao } from "@/server/scanner/verificacoes";

describe("proteção contra SSRF: validação do endereço", () => {
  it.each([
    ["http://127.0.0.1", "IP"], ["https://[::1]/", "IP"], ["http://2130706433", "inválido|IP"], ["http://0x7f.0.0.1", "inválido|IP"],
    ["file:///etc/passwd", "http"], ["ftp://exemplo.com.br", "http"], ["gopher://exemplo.com.br", "http"],
    ["https://user:senha@exemplo.com.br", "usuário"], ["https://exemplo.com.br:8080", "portas"], ["https://exemplo.com.br:22", "portas"],
    ["https://localhost", "internos|inválido"], ["https://intranet.local", "internos"], ["https://servidor.internal", "internos"],
    ["https://sem-ponto", "inválido"],
  ])("bloqueia %s", (url, msg) => {
    expect(() => validarUrl(url)).toThrow(new RegExp(msg, "i"));
  });
  it("aceita domínio público, completa https e remove o fragmento", () => {
    const v = validarUrl("Exemplo.com.br/contato#topo");
    expect(v.url.toString()).toBe("https://exemplo.com.br/contato");
    expect(v.host).toBe("exemplo.com.br");
  });
});

describe("proteção contra SSRF: endereços resolvidos", () => {
  it.each(["10.0.0.5", "172.16.3.4", "192.168.1.1", "127.0.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1",
    "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2002:a00:1::1", "2001:db8::1"])("bloqueia %s", (ip) => {
    expect(ipBloqueado(ip)).toBe(true);
  });
  it.each(["8.8.8.8", "200.160.2.3", "2606:4700:4700::1111"])("permite %s", (ip) => {
    expect(ipBloqueado(ip)).toBe(false);
  });
  it("recusa o domínio se QUALQUER endereço for interno (proteção contra rebinding por múltiplos registros)", async () => {
    const resolver = async () => [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.8", family: 4 }];
    await expect(resolverSeguro("exemplo.com.br", resolver)).rejects.toBeInstanceOf(ErroBloqueio);
  });
  it("devolve o IP validado, que é o usado na conexão", async () => {
    const resolver = async () => [{ address: "2606:4700::1", family: 6 }, { address: "93.184.216.34", family: 4 }];
    expect((await resolverSeguro("exemplo.com.br", resolver)).ip).toBe("93.184.216.34");
  });
});

const resp = (p: Partial<Resposta>): Resposta => ({ url: "https://exemplo.com.br/", status: 200, headers: {}, setCookies: [], corpo: "", truncado: false, ip: "93.184.216.34", ...p });

describe("verificações do site", () => {
  it("cabeçalhos ausentes são proteção adicional, não problema confirmado", () => {
    const a = verificarCabecalhos(resp({}));
    expect(a.every((x) => x.resultado !== "aprovado" && !x.confirmado)).toBe(true);
    const b = verificarCabecalhos(resp({ headers: { "strict-transport-security": "max-age=31536000", "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "permissions-policy": "camera=()" } }));
    expect(b.every((x) => x.resultado === "aprovado")).toBe(true);
  });
  it("certificado vencido é crítico e confirmado", () => {
    const a = verificarHttps({ https: resp({ tls: { protocolo: "TLSv1.3", autorizado: false, erro: "CERT_HAS_EXPIRED",
      certificado: { emitidoPara: "x", emissor: "y", validoDe: "", validoAte: "", diasRestantes: -3, nomes: [] } } }),
      http: { status: 301, location: "https://exemplo.com.br/" }, tls10: false, tls11: false });
    const cert = a.find((x) => x.codigo === "certificado_valido")!;
    expect(cert.resultado).toBe("critico");
    expect(cert.confirmado).toBe(true);
  });
  it("TLS antigo não testável vira 'não verificado', nunca aprovado", () => {
    const a = verificarHttps({ https: resp({ tls: { protocolo: "TLSv1.3", autorizado: true } }), http: null, tls10: null, tls11: null });
    expect(a.find((x) => x.codigo === "tls_antigo")!.resultado).toBe("nao_verificado");
    expect(a.find((x) => x.codigo === "redireciona_https")!.resultado).toBe("nao_verificado");
  });
  it("cookie de sessão sem Secure/HttpOnly é alto", () => {
    const a = verificarCookies(resp({ setCookies: ["PHPSESSID=abc; path=/"] }), true);
    expect(a[0].resultado).toBe("alto");
    expect(verificarCookies(resp({ setCookies: ["sid=1; Secure; HttpOnly; SameSite=Lax"] }), true)[0].resultado).toBe("aprovado");
  });
  it("script por HTTP em página HTTPS é conteúdo misto alto; CORS refletido com credenciais é alto", () => {
    const a = verificarConteudo(resp({ corpo: '<script src="http://cdn.exemplo.com/a.js"></script>' }), true,
      { acao: "https://verificacao.safeguard.invalid", credenciais: true });
    expect(a.find((x) => x.codigo === "conteudo_misto")!.resultado).toBe("alto");
    expect(a.find((x) => x.codigo === "cors")!.resultado).toBe("alto");
  });
  it("DKIM não encontrado não é acusado como ausente; SPF +all é permissivo", () => {
    const a = verificarDominio({ dominio: "exemplo.com.br", spf: ["v=spf1 include:x +all"], dmarc: ["v=DMARC1; p=reject"], dkim: { validos: [], revogados: [], curinga: false, curingaRevogado: false }, dnssec: null, caa: [] });
    expect(a.find((x) => x.codigo === "dkim")!.resultado).toBe("nao_verificado");
    expect(a.find((x) => x.codigo === "spf")!.resultado).toBe("moderado");
    expect(a.find((x) => x.codigo === "dmarc")!.resultado).toBe("aprovado");
  });
  it("reputação sem integração configurada não é simulada", () => {
    const [r] = verificarReputacao({ configurado: false });
    expect(r.resultado).toBe("nao_verificado");
  });
  it("pontuação ignora não verificados e crítico eleva o risco", () => {
    const base = verificarCabecalhos(resp({ headers: { "strict-transport-security": "max-age=31536000", "content-security-policy": "x; frame-ancestors 'none'",
      "x-content-type-options": "nosniff", "referrer-policy": "x", "permissions-policy": "x" } }));
    expect(pontuarSite([...base, ...verificarReputacao({ configurado: false })]).pontuacao).toBe(100);
    const comCritico = pontuarSite([...base, ...verificarHttps({ https: null, http: null, tls10: null, tls11: null })]);
    expect(["alto", "critico"]).toContain(comCritico.nivel);
  });
});

describe("conexão presa ao IP validado (rede real, servidor local)", () => {
  it("conecta pelo IP informado, mesmo com um nome que não resolve", async () => {
    const { createServer } = await import("node:http");
    const { requisitar } = await import("@/server/scanner/rede");
    const srv = createServer((req, res) => { res.setHeader("x-host-recebido", String(req.headers.host)); res.end("ok"); });
    await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
    const porta = (srv.address() as { port: number }).port;
    try {
      // "nao-existe.invalid" nunca resolve: se a conexão consultasse o DNS, falharia.
      const r = await requisitar(new URL(`http://nao-existe.invalid:${porta}/`), "127.0.0.1", 4);
      expect(r.status).toBe(200);
      expect(r.headers["x-host-recebido"]).toBe(`nao-existe.invalid:${porta}`);
    } finally {
      srv.close();
    }
  });
});

describe("DKIM: só chave publicada conta como aprovado", () => {
  const base = { dominio: "exemplo.com.br", spf: ["v=spf1 -all"], dmarc: ["v=DMARC1; p=reject"], dnssec: true, caa: [] };
  const dkim = (k: { validos?: string[]; revogados?: string[]; curinga?: boolean; curingaRevogado?: boolean }) =>
    verificarDominio({ ...base, dkim: { validos: [], revogados: [], curinga: false, curingaRevogado: false, ...k } }).find((x) => x.codigo === "dkim")!;
  it("curinga revogado (domínio que não envia e-mail) é informativo, não aprovado", () => {
    expect(dkim({ curinga: true, curingaRevogado: true, revogados: ["default", "google"] }).resultado).toBe("informativo");
  });
  it("curinga com chave não comprova nada", () => {
    expect(dkim({ curinga: true, validos: ["default"] }).resultado).toBe("nao_verificado");
  });
  it("chave publicada num seletor comum, sem curinga, é aprovado", () => {
    expect(dkim({ validos: ["selector1"] }).resultado).toBe("aprovado");
  });
  it("só chaves revogadas é informativo", () => {
    expect(dkim({ revogados: ["default"] }).resultado).toBe("informativo");
  });
});
