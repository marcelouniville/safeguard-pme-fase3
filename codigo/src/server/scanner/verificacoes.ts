// Regras de análise do site. Funções puras: recebem o que foi coletado e devolvem achados.
// Nada aqui acessa a rede, para poder ser testado com respostas montadas.
import type { InfoCertificado, Resposta } from "./rede";

export type ResultadoVerificacao = "critico" | "alto" | "moderado" | "baixo" | "informativo" | "aprovado" | "nao_verificado";
export type Grupo = "https" | "cabecalhos" | "cookies" | "exposicao" | "conteudo" | "dominio" | "reputacao";

export interface Achado {
  grupo: Grupo;
  codigo: string;
  titulo: string;
  resultado: ResultadoVerificacao;
  /** true = problema confirmado; false = ausência de uma proteção adicional. */
  confirmado: boolean;
  peso: number;
  explicacao: string;
  impacto?: string;
  recomendacao?: string;
  responsavel?: string;
  evidencia: Record<string, unknown>;
}

const DEV = "Desenvolvedor do site";
const HOSPEDAGEM = "Hospedagem ou servidor";
const DNS_RESP = "Responsável pelo domínio (DNS)";

const naoVerificado = (grupo: Grupo, codigo: string, titulo: string, motivo: string, peso = 1): Achado => ({
  grupo, codigo, titulo, resultado: "nao_verificado", confirmado: false, peso, explicacao: motivo, evidencia: { motivo },
});

// ---------------------------------------------------------------- HTTPS e certificado
export function verificarHttps(p: {
  https: Resposta | null; erroHttps?: string; http: { status: number; location?: string } | null; erroHttp?: string;
  tls10: boolean | null; tls11: boolean | null;
}): Achado[] {
  const a: Achado[] = [];
  if (!p.https) {
    a.push({ grupo: "https", codigo: "https_disponivel", titulo: "Site acessível por HTTPS", resultado: "critico", confirmado: true, peso: 5,
      explicacao: "Não foi possível abrir o site por conexão segura (HTTPS).",
      impacto: "Informações digitadas pelos visitantes, como formulários e senhas, podem trafegar sem criptografia e ser interceptadas.",
      recomendacao: "Instalar um certificado (há opções gratuitas) e habilitar HTTPS em todo o site.", responsavel: HOSPEDAGEM,
      evidencia: { erro: p.erroHttps ?? "sem resposta" } });
    return a;
  }
  const t = p.https.tls;
  const cert = t?.certificado;
  a.push({ grupo: "https", codigo: "https_disponivel", titulo: "Site acessível por HTTPS", resultado: "aprovado", confirmado: false, peso: 5,
    explicacao: "O site responde por conexão segura (HTTPS).", evidencia: { status: p.https.status, url: p.https.url } });

  if (!t || !cert) {
    a.push(naoVerificado("https", "certificado_valido", "Certificado digital válido", "Não foi possível ler o certificado.", 5));
  } else if (!t.autorizado) {
    const expirado = cert.diasRestantes < 0;
    a.push({ grupo: "https", codigo: "certificado_valido", titulo: "Certificado digital válido", resultado: "critico", confirmado: true, peso: 5,
      explicacao: expirado ? "O certificado digital do site está vencido." : "O certificado digital não é confiável para este endereço.",
      impacto: "Navegadores exibem alerta de site inseguro, e visitantes podem desistir ou ficar expostos a interceptação.",
      recomendacao: expirado ? "Renovar o certificado e ativar a renovação automática." : "Emitir um certificado válido para o domínio, por uma autoridade reconhecida.",
      responsavel: HOSPEDAGEM, evidencia: { erro: t.erro, ...resumoCert(cert) } });
  } else if (cert.diasRestantes <= 14) {
    a.push({ grupo: "https", codigo: "certificado_valido", titulo: "Certificado digital válido", resultado: "moderado", confirmado: true, peso: 5,
      explicacao: `O certificado é válido, mas vence em ${cert.diasRestantes} dias.`,
      impacto: "Se não for renovado a tempo, o site passa a exibir alerta de insegurança.",
      recomendacao: "Confirmar que a renovação automática está ativa.", responsavel: HOSPEDAGEM, evidencia: resumoCert(cert) });
  } else {
    a.push({ grupo: "https", codigo: "certificado_valido", titulo: "Certificado digital válido", resultado: "aprovado", confirmado: false, peso: 5,
      explicacao: `Certificado válido, emitido por ${cert.emissor || "autoridade reconhecida"}, com ${cert.diasRestantes} dias até o vencimento.`,
      evidencia: resumoCert(cert) });
  }

  const proto = t?.protocolo;
  if (proto) {
    const moderno = proto === "TLSv1.3" || proto === "TLSv1.2";
    a.push({ grupo: "https", codigo: "tls_negociado", titulo: "Versão do protocolo de segurança", resultado: moderno ? "aprovado" : "alto",
      confirmado: !moderno, peso: 3,
      explicacao: moderno ? `A conexão usou ${proto}, uma versão atual.` : `A conexão usou ${proto}, uma versão antiga e vulnerável.`,
      recomendacao: moderno ? undefined : "Habilitar TLS 1.2 e 1.3 e desativar versões antigas.", responsavel: moderno ? undefined : HOSPEDAGEM,
      evidencia: { protocolo: proto } });
  }
  if (p.tls10 === null && p.tls11 === null) {
    a.push(naoVerificado("https", "tls_antigo", "Versões antigas do TLS desativadas",
      "Este servidor de análise não consegue negociar TLS 1.0/1.1 para testar a recusa.", 2));
  } else if (p.tls10 || p.tls11) {
    const versoes = [p.tls10 && "TLS 1.0", p.tls11 && "TLS 1.1"].filter(Boolean).join(" e ");
    a.push({ grupo: "https", codigo: "tls_antigo", titulo: "Versões antigas do TLS desativadas", resultado: "moderado", confirmado: true, peso: 2,
      explicacao: `O servidor ainda aceita ${versoes}, versões consideradas inseguras.`,
      impacto: "Permite conexões com criptografia fraca, sujeitas a ataques conhecidos.",
      recomendacao: "Desativar TLS 1.0 e 1.1 na configuração do servidor.", responsavel: HOSPEDAGEM, evidencia: { tls10: p.tls10, tls11: p.tls11 } });
  } else {
    a.push({ grupo: "https", codigo: "tls_antigo", titulo: "Versões antigas do TLS desativadas", resultado: "aprovado", confirmado: false, peso: 2,
      explicacao: "O servidor recusou conexões com TLS 1.0 e 1.1.", evidencia: { tls10: p.tls10, tls11: p.tls11 } });
  }

  if (!p.http) {
    a.push(naoVerificado("https", "redireciona_https", "Redirecionamento de HTTP para HTTPS", p.erroHttp ? "A porta 80 (HTTP) não respondeu." : "Não testado.", 2));
  } else {
    const vaiParaHttps = p.http.status >= 300 && p.http.status < 400 && (p.http.location ?? "").startsWith("https://");
    a.push({ grupo: "https", codigo: "redireciona_https", titulo: "Redirecionamento de HTTP para HTTPS",
      resultado: vaiParaHttps ? "aprovado" : "moderado", confirmado: !vaiParaHttps, peso: 2,
      explicacao: vaiParaHttps ? "Quem acessa por http:// é levado automaticamente para a versão segura."
        : "O endereço http:// abre o site sem redirecionar para a versão segura.",
      impacto: vaiParaHttps ? undefined : "Visitantes que digitam o endereço sem https podem navegar sem criptografia.",
      recomendacao: vaiParaHttps ? undefined : "Configurar redirecionamento permanente (301) de HTTP para HTTPS.",
      responsavel: vaiParaHttps ? undefined : HOSPEDAGEM, evidencia: { status: p.http.status, location: p.http.location ?? null } });
  }
  return a;
}

function resumoCert(c: InfoCertificado) {
  return { emitidoPara: c.emitidoPara, emissor: c.emissor, validoAte: c.validoAte, diasRestantes: c.diasRestantes, nomes: c.nomes.slice(0, 10) };
}

// ---------------------------------------------------------------- Cabeçalhos
export function verificarCabecalhos(r: Resposta): Achado[] {
  const h = r.headers;
  const a: Achado[] = [];
  const add = (codigo: string, titulo: string, okCond: boolean, peso: number, se: { ok: string; falta: string; impacto: string; rec: string; nivel?: ResultadoVerificacao }, evid: unknown) =>
    a.push({ grupo: "cabecalhos", codigo, titulo, resultado: okCond ? "aprovado" : se.nivel ?? "baixo", confirmado: false, peso,
      explicacao: okCond ? se.ok : se.falta, impacto: okCond ? undefined : se.impacto, recomendacao: okCond ? undefined : se.rec,
      responsavel: okCond ? undefined : DEV, evidencia: { valor: evid ?? null } });

  const hsts = h["strict-transport-security"];
  const maxAge = Number(hsts?.match(/max-age=(\d+)/i)?.[1] ?? 0);
  add("hsts", "HSTS (forçar conexão segura)", maxAge >= 15_552_000, 3, {
    ok: "O navegador é instruído a usar sempre HTTPS neste site.",
    falta: hsts ? `HSTS configurado com duração curta (${maxAge} s).` : "O cabeçalho HSTS não está configurado.",
    impacto: "Sem HSTS, um primeiro acesso por http:// pode ser interceptado antes do redirecionamento.",
    rec: "Adicionar Strict-Transport-Security com max-age de pelo menos 6 meses (15552000).", nivel: "moderado" }, hsts);

  const csp = h["content-security-policy"];
  add("csp", "Política de segurança de conteúdo (CSP)", Boolean(csp), 3, {
    ok: /unsafe-inline/.test(csp ?? "") ? "Há CSP, mas ela permite scripts inline (unsafe-inline), o que reduz a proteção." : "O site define uma política que limita de onde scripts podem ser carregados.",
    falta: "O site não define Content-Security-Policy.",
    impacto: "Uma falha de injeção de script (XSS) tem mais chance de ser explorada.",
    rec: "Definir uma CSP começando em modo de relatório (Report-Only) e depois aplicá-la.", nivel: "moderado" }, csp?.slice(0, 300));

  const xfo = h["x-frame-options"];
  const frameAncestors = /frame-ancestors/i.test(csp ?? "");
  add("clickjacking", "Proteção contra clickjacking", Boolean(xfo) || frameAncestors, 2, {
    ok: "O site impede ser exibido dentro de páginas de terceiros.",
    falta: "O site pode ser carregado dentro de um quadro (iframe) em outro site.",
    impacto: "Permite enganar visitantes com cliques escondidos sobre o site (clickjacking).",
    rec: "Adicionar X-Frame-Options: DENY ou a diretiva frame-ancestors na CSP." }, xfo ?? (frameAncestors ? "frame-ancestors" : null));

  add("nosniff", "X-Content-Type-Options", (h["x-content-type-options"] ?? "").toLowerCase().includes("nosniff"), 1, {
    ok: "O navegador não tenta adivinhar o tipo dos arquivos.", falta: "O cabeçalho X-Content-Type-Options: nosniff não está presente.",
    impacto: "Arquivos enviados podem ser interpretados como scripts em navegadores antigos.", rec: "Adicionar X-Content-Type-Options: nosniff." },
  h["x-content-type-options"]);

  add("referrer", "Referrer-Policy", Boolean(h["referrer-policy"]), 1, {
    ok: "O site controla quais dados de navegação são enviados a outros sites.", falta: "Não há Referrer-Policy definida.",
    impacto: "Endereços internos com parâmetros podem vazar para sites externos.", rec: "Adicionar Referrer-Policy: strict-origin-when-cross-origin." },
  h["referrer-policy"]);

  add("permissions", "Permissions-Policy", Boolean(h["permissions-policy"]), 0.5, {
    ok: "O site limita o uso de recursos como câmera e localização.", falta: "Não há Permissions-Policy definida.",
    impacto: "Proteção adicional ausente; o risco direto é baixo.", rec: "Adicionar Permissions-Policy restringindo câmera, microfone e localização." },
  h["permissions-policy"]);
  return a;
}

// ---------------------------------------------------------------- Cookies
const NOME_SESSAO = /sess|auth|token|sid|login|jwt|remember|connect\.sid|phpsessid|jsessionid|asp\.net/i;

export function verificarCookies(r: Resposta, https: boolean): Achado[] {
  if (r.setCookies.length === 0) {
    return [{ grupo: "cookies", codigo: "cookies", titulo: "Atributos de segurança dos cookies", resultado: "informativo", confirmado: false, peso: 0,
      explicacao: "A página inicial não definiu cookies. Páginas internas não foram analisadas.", evidencia: { quantidade: 0 } }];
  }
  const problemas: { nome: string; faltam: string[]; sessao: boolean }[] = [];
  for (const c of r.setCookies) {
    const [par, ...attrs] = c.split(";").map((s) => s.trim());
    const nome = par.split("=")[0];
    const a = attrs.map((x) => x.toLowerCase());
    const faltam: string[] = [];
    if (https && !a.includes("secure")) faltam.push("Secure");
    const sessao = NOME_SESSAO.test(nome);
    if (sessao && !a.includes("httponly")) faltam.push("HttpOnly");
    if (!a.some((x) => x.startsWith("samesite="))) faltam.push("SameSite");
    if (faltam.length) problemas.push({ nome, faltam, sessao });
  }
  if (problemas.length === 0) {
    return [{ grupo: "cookies", codigo: "cookies", titulo: "Atributos de segurança dos cookies", resultado: "aprovado", confirmado: false, peso: 2,
      explicacao: `Os ${r.setCookies.length} cookies da página inicial têm os atributos de segurança esperados.`, evidencia: { quantidade: r.setCookies.length } }];
  }
  const sessaoSemProtecao = problemas.some((p) => p.sessao && (p.faltam.includes("Secure") || p.faltam.includes("HttpOnly")));
  return [{ grupo: "cookies", codigo: "cookies", titulo: "Atributos de segurança dos cookies",
    resultado: sessaoSemProtecao ? "alto" : "baixo", confirmado: sessaoSemProtecao, peso: 2,
    explicacao: `${problemas.length} de ${r.setCookies.length} cookies estão sem atributos de segurança.`,
    impacto: sessaoSemProtecao ? "Cookies que parecem de sessão podem ser lidos por scripts ou enviados sem criptografia, facilitando o sequestro da sessão."
      : "Os cookies sem atributos parecem não ser de sessão; o risco é baixo, mas a configuração pode ser melhorada.",
    recomendacao: "Marcar os cookies com Secure, HttpOnly (quando não precisam ser lidos por script) e SameSite=Lax ou Strict.",
    responsavel: DEV, evidencia: { cookies: problemas.slice(0, 15) } }];
}

// ---------------------------------------------------------------- Exposição de informações
export function verificarExposicao(r: Resposta, securityTxt: boolean | null): Achado[] {
  const a: Achado[] = [];
  const server = r.headers["server"];
  const powered = r.headers["x-powered-by"];
  const comVersao = [server, powered].filter((v): v is string => Boolean(v && /\d+\.\d+/.test(v)));
  a.push({ grupo: "exposicao", codigo: "versao_servidor", titulo: "Versão do software exposta", resultado: comVersao.length ? "baixo" : "aprovado",
    confirmado: comVersao.length > 0, peso: 1.5,
    explicacao: comVersao.length ? "O servidor informa nome e versão do software que usa." : "O servidor não informa versões de software nos cabeçalhos.",
    impacto: comVersao.length ? "Facilita a quem procura sites com versões vulneráveis conhecidas." : undefined,
    recomendacao: comVersao.length ? "Ocultar versões nos cabeçalhos Server e X-Powered-By." : undefined,
    responsavel: comVersao.length ? HOSPEDAGEM : undefined, evidencia: { server: server ?? null, xPoweredBy: powered ?? null } });

  const gerador = r.corpo.match(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']+)["']/i)?.[1];
  if (gerador) {
    const versao = /\d+\.\d+/.test(gerador);
    a.push({ grupo: "exposicao", codigo: "gerador", titulo: "Plataforma e versão no código da página", resultado: versao ? "baixo" : "informativo",
      confirmado: versao, peso: versao ? 1 : 0, explicacao: `A página declara ser gerada por "${gerador.slice(0, 80)}".`,
      recomendacao: versao ? "Remover a versão da tag generator e manter a plataforma sempre atualizada." : undefined,
      responsavel: versao ? DEV : undefined, evidencia: { generator: gerador.slice(0, 120) } });
  }

  const listagem = /<title>\s*Index of \//i.test(r.corpo);
  const erroDebug = /(Fatal error|Stack trace:|Traceback \(most recent call last\)|Warning:\s+\w+\(\)|SQLSTATE\[|ORA-\d{5}|at [\w.$]+\([\w.]+\.java:\d+\))/i.test(r.corpo);
  a.push({ grupo: "exposicao", codigo: "erros_listagem", titulo: "Listagem de arquivos e mensagens de erro técnicas",
    resultado: listagem ? "alto" : erroDebug ? "moderado" : "aprovado", confirmado: listagem || erroDebug, peso: 2,
    explicacao: listagem ? "A página inicial mostra a listagem de arquivos do servidor."
      : erroDebug ? "A página inicial exibe mensagens de erro técnicas do sistema." : "A página inicial não exibe listagem de arquivos nem erros técnicos.",
    impacto: listagem || erroDebug ? "Revela estrutura interna e detalhes que ajudam um ataque." : undefined,
    recomendacao: listagem ? "Desativar a listagem de diretórios no servidor." : erroDebug ? "Desativar a exibição de erros detalhados em produção." : undefined,
    responsavel: listagem ? HOSPEDAGEM : erroDebug ? DEV : undefined, evidencia: { listagem, erroTecnico: erroDebug } });

  a.push(securityTxt === null
    ? naoVerificado("exposicao", "security_txt", "Canal para relato de vulnerabilidades (security.txt)", "Não foi possível consultar /.well-known/security.txt.", 0)
    : { grupo: "exposicao", codigo: "security_txt", titulo: "Canal para relato de vulnerabilidades (security.txt)", resultado: "informativo",
        confirmado: false, peso: 0,
        explicacao: securityTxt ? "O site publica um contato para relato de falhas de segurança." : "O site não publica um contato para relato de falhas (security.txt). É uma boa prática opcional.",
        evidencia: { presente: securityTxt } });
  return a;
}

// ---------------------------------------------------------------- Conteúdo misto e CORS
export function verificarConteudo(r: Resposta, https: boolean, cors: { acao: string | null; credenciais: boolean } | null): Achado[] {
  const a: Achado[] = [];
  if (https) {
    const ativos = [...r.corpo.matchAll(/<(script|iframe)[^>]+src=["'](http:\/\/[^"']+)["']/gi)].map((m) => m[2]);
    const estilos = [...r.corpo.matchAll(/<link[^>]+href=["'](http:\/\/[^"']+)["'][^>]*>/gi)].filter((m) => /stylesheet/i.test(m[0])).map((m) => m[1]);
    const passivos = [...r.corpo.matchAll(/<(img|audio|video|source)[^>]+src=["'](http:\/\/[^"']+)["']/gi)].map((m) => m[2]);
    const formularios = [...r.corpo.matchAll(/<form[^>]+action=["'](http:\/\/[^"']+)["']/gi)].map((m) => m[1]);
    const grave = ativos.length + estilos.length + formularios.length;
    a.push({ grupo: "conteudo", codigo: "conteudo_misto", titulo: "Conteúdo misto (HTTP dentro de HTTPS)",
      resultado: grave ? "alto" : passivos.length ? "baixo" : "aprovado", confirmado: grave + passivos.length > 0, peso: 2.5,
      explicacao: grave ? `A página segura carrega ${grave} recurso(s) ativo(s) ou formulário(s) por HTTP.`
        : passivos.length ? `A página segura carrega ${passivos.length} imagem(ns) ou mídia por HTTP.` : "Não foram encontrados recursos carregados por HTTP na página inicial.",
      impacto: grave ? "Scripts ou envios de formulário sem criptografia podem ser alterados ou lidos no caminho." : passivos.length ? "Navegadores podem exibir alerta de conteúdo inseguro." : undefined,
      recomendacao: grave || passivos.length ? "Trocar todos os endereços http:// por https:// na página." : undefined,
      responsavel: grave || passivos.length ? DEV : undefined,
      evidencia: { scripts: ativos.slice(0, 10), estilos: estilos.slice(0, 10), formularios: formularios.slice(0, 5), midia: passivos.slice(0, 10) } });
  } else {
    a.push(naoVerificado("conteudo", "conteudo_misto", "Conteúdo misto (HTTP dentro de HTTPS)", "O site não está em HTTPS; todo o conteúdo já trafega sem criptografia.", 0));
  }
  if (!cors) {
    a.push(naoVerificado("conteudo", "cors", "Compartilhamento entre origens (CORS)", "Não foi possível testar a resposta a uma origem externa.", 1.5));
  } else {
    const reflete = cors.acao === "https://verificacao.safeguard.invalid";
    const curinga = cors.acao === "*";
    const grave = (reflete || curinga) && cors.credenciais;
    a.push({ grupo: "conteudo", codigo: "cors", titulo: "Compartilhamento entre origens (CORS)",
      resultado: grave ? "alto" : reflete ? "moderado" : curinga ? "informativo" : "aprovado", confirmado: grave || reflete, peso: 1.5,
      explicacao: grave ? "O site autoriza qualquer origem a ler respostas com credenciais do visitante."
        : reflete ? "O site devolve como autorizada qualquer origem que se apresente." : curinga ? "O site permite leitura pública (Access-Control-Allow-Origin: *), comum em conteúdo público."
        : "O site não libera acesso às respostas para origens desconhecidas.",
      impacto: grave || reflete ? "Outro site pode ler dados da página em nome de um visitante logado." : undefined,
      recomendacao: grave || reflete ? "Liberar CORS apenas para origens específicas e confiáveis." : undefined,
      responsavel: grave || reflete ? DEV : undefined, evidencia: { allowOrigin: cors.acao, allowCredentials: cors.credenciais } });
  }
  return a;
}

// ---------------------------------------------------------------- Domínio e e-mail (DNS)
export interface DadosDns {
  spf: string[] | null;
  dmarc: string[] | null;
  /** Seletores comuns: com chave publicada, com chave revogada (p= vazio) e se um seletor aleatório também responde. */
  dkim: { validos: string[]; revogados: string[]; curinga: boolean; curingaRevogado: boolean } | null;
  dnssec: boolean | null;
  caa: string[] | null;
  dominio: string;
}

export function verificarDominio(d: DadosDns): Achado[] {
  const a: Achado[] = [];
  if (d.spf === null) a.push(naoVerificado("dominio", "spf", "SPF (remetentes autorizados de e-mail)", "A consulta DNS do SPF falhou.", 2.5));
  else {
    const spf = d.spf.filter((t) => /^v=spf1/i.test(t));
    const permissivo = spf.some((t) => /[+?]all\b/i.test(t) || !/[-~]all\b|redirect=/i.test(t));
    a.push({ grupo: "dominio", codigo: "spf", titulo: "SPF (remetentes autorizados de e-mail)",
      resultado: spf.length === 0 ? "moderado" : spf.length > 1 ? "moderado" : permissivo ? "moderado" : "aprovado",
      confirmado: spf.length !== 1 || permissivo, peso: 2.5,
      explicacao: spf.length === 0 ? `O domínio ${d.dominio} não publica SPF.` : spf.length > 1 ? "Há mais de um registro SPF, o que invalida a política."
        : permissivo ? "O SPF existe, mas é permissivo e não bloqueia remetentes falsos." : "O domínio informa quais servidores podem enviar e-mail em seu nome.",
      impacto: spf.length === 1 && !permissivo ? undefined : "Golpistas conseguem enviar e-mails que parecem vir da empresa.",
      recomendacao: spf.length === 1 && !permissivo ? undefined : "Publicar um único registro SPF terminando em ~all ou -all.",
      responsavel: spf.length === 1 && !permissivo ? undefined : DNS_RESP, evidencia: { registros: spf } });
  }
  if (d.dmarc === null) a.push(naoVerificado("dominio", "dmarc", "DMARC (proteção contra falsificação de e-mail)", "A consulta DNS do DMARC falhou.", 2.5));
  else {
    const reg = d.dmarc.find((t) => /^v=DMARC1/i.test(t));
    const politica = reg?.match(/;\s*p=(\w+)/i)?.[1]?.toLowerCase();
    const forte = politica === "quarantine" || politica === "reject";
    a.push({ grupo: "dominio", codigo: "dmarc", titulo: "DMARC (proteção contra falsificação de e-mail)",
      resultado: !reg ? "moderado" : forte ? "aprovado" : "baixo", confirmado: !reg, peso: 2.5,
      explicacao: !reg ? `O domínio ${d.dominio} não publica DMARC.` : forte ? `DMARC ativo com política "${politica}".`
        : "DMARC publicado apenas em modo de monitoramento (p=none): e-mails falsos ainda são entregues.",
      impacto: forte ? undefined : "E-mails falsos em nome da empresa têm mais chance de chegar aos destinatários.",
      recomendacao: forte ? undefined : "Publicar DMARC e evoluir para p=quarantine ou p=reject após monitorar os relatórios.",
      responsavel: forte ? undefined : DNS_RESP, evidencia: { registro: reg ?? null } });
  }
  const k = d.dkim;
  const TITULO_DKIM = "DKIM (assinatura dos e-mails)";
  if (k === null) {
    a.push(naoVerificado("dominio", "dkim", TITULO_DKIM, "A consulta DNS dos seletores DKIM falhou.", 1.5));
  } else if (k.curinga) {
    // Qualquer seletor responde: os comuns não provam nada sobre a assinatura real.
    a.push(k.curingaRevogado
      ? { grupo: "dominio", codigo: "dkim", titulo: TITULO_DKIM, resultado: "informativo", confirmado: false, peso: 0,
          explicacao: "O domínio publica uma chave DKIM revogada para qualquer seletor. É a configuração usada por domínios que declaram não enviar e-mail.",
          evidencia: { curinga: true, chaveRevogada: true } }
      : naoVerificado("dominio", "dkim", TITULO_DKIM, "O domínio responde a qualquer seletor DKIM (registro curinga), então não é possível saber qual chave assina os e-mails reais.", 1.5));
  } else if (k.validos.length) {
    a.push({ grupo: "dominio", codigo: "dkim", titulo: TITULO_DKIM, resultado: "aprovado", confirmado: false, peso: 1.5,
      explicacao: `Encontrada chave DKIM publicada nos seletores: ${k.validos.join(", ")}.`, evidencia: { seletores: k.validos, revogados: k.revogados } });
  } else if (k.revogados.length) {
    a.push({ grupo: "dominio", codigo: "dkim", titulo: TITULO_DKIM, resultado: "informativo", confirmado: false, peso: 0,
      explicacao: `Os seletores ${k.revogados.join(", ")} têm a chave revogada (sem chave pública). Nenhuma chave ativa foi encontrada nos seletores comuns.`,
      evidencia: { revogados: k.revogados } });
  } else {
    a.push(naoVerificado("dominio", "dkim", TITULO_DKIM,
      "O DKIM depende de um seletor definido pelo provedor de e-mail. Os seletores mais comuns não foram encontrados, mas isso não prova que o DKIM esteja ausente.", 1.5));
  }
  if (d.dnssec === null) a.push(naoVerificado("dominio", "dnssec", "DNSSEC", "A consulta de validação DNSSEC não respondeu.", 1));
  else a.push({ grupo: "dominio", codigo: "dnssec", titulo: "DNSSEC", resultado: d.dnssec ? "aprovado" : "baixo", confirmado: false, peso: 1,
    explicacao: d.dnssec ? "As respostas DNS do domínio são assinadas (DNSSEC)." : "O domínio não usa DNSSEC.",
    impacto: d.dnssec ? undefined : "Proteção adicional ausente contra falsificação de respostas DNS.",
    recomendacao: d.dnssec ? undefined : "Ativar DNSSEC no registrador e no provedor de DNS, se disponível.", responsavel: d.dnssec ? undefined : DNS_RESP,
    evidencia: { validado: d.dnssec } });
  if (d.caa === null) a.push(naoVerificado("dominio", "caa", "CAA (autoridades certificadoras autorizadas)", "A consulta CAA falhou.", 0.5));
  else a.push({ grupo: "dominio", codigo: "caa", titulo: "CAA (autoridades certificadoras autorizadas)", resultado: d.caa.length ? "aprovado" : "baixo",
    confirmado: false, peso: 0.5,
    explicacao: d.caa.length ? "O domínio restringe quais autoridades podem emitir certificados para ele." : "O domínio não restringe quem pode emitir certificados (CAA).",
    recomendacao: d.caa.length ? undefined : "Publicar registro CAA com a autoridade certificadora usada.", responsavel: d.caa.length ? undefined : DNS_RESP,
    evidencia: { registros: d.caa } });
  return a;
}

// ---------------------------------------------------------------- Reputação
export function verificarReputacao(r: { configurado: false } | { configurado: true; erro?: string; ameacas: string[] }): Achado[] {
  if (!r.configurado) {
    return [naoVerificado("reputacao", "safe_browsing", "Reputação (listas de sites maliciosos)",
      "Integração de reputação não configurada neste ambiente. Nenhum resultado foi simulado.", 0)];
  }
  if (r.erro) return [naoVerificado("reputacao", "safe_browsing", "Reputação (listas de sites maliciosos)", `A consulta de reputação falhou: ${r.erro}`, 0)];
  const lista = r.ameacas.length > 0;
  return [{ grupo: "reputacao", codigo: "safe_browsing", titulo: "Reputação (listas de sites maliciosos)", resultado: lista ? "critico" : "aprovado",
    confirmado: lista, peso: 4,
    explicacao: lista ? `O endereço consta em lista de ameaças: ${r.ameacas.join(", ")}.` : "O endereço não consta nas listas consultadas (Google Safe Browsing).",
    impacto: lista ? "Navegadores bloqueiam o acesso e a empresa pode estar distribuindo conteúdo malicioso." : undefined,
    recomendacao: lista ? "Investigar comprometimento do site com um especialista e solicitar revisão após a limpeza." : undefined,
    responsavel: lista ? "Especialista em segurança" : undefined, evidencia: { ameacas: r.ameacas } }];
}

// ---------------------------------------------------------------- Pontuação
const VALOR: Record<ResultadoVerificacao, number | null> = {
  aprovado: 1, baixo: 0.75, moderado: 0.45, alto: 0.15, critico: 0, informativo: null, nao_verificado: null,
};

export function pontuarSite(achados: Achado[]) {
  let soma = 0;
  let pesos = 0;
  let pesoTotal = 0;
  for (const a of achados) {
    if (a.resultado === "informativo" || a.peso <= 0) continue;
    pesoTotal += a.peso;
    const v = VALOR[a.resultado];
    if (v === null) continue;
    soma += a.peso * v;
    pesos += a.peso;
  }
  const pontuacao = pesos > 0 ? Math.round((100 * soma) / pesos) : 0;
  const criticos = achados.filter((a) => a.resultado === "critico").length;
  const altos = achados.filter((a) => a.resultado === "alto").length;
  let nivel: "critico" | "alto" | "moderado" | "baixo" = pontuacao <= 30 ? "critico" : pontuacao <= 55 ? "alto" : pontuacao <= 75 ? "moderado" : "baixo";
  if (criticos > 0 && nivel !== "critico") nivel = criticos >= 2 ? "critico" : "alto";
  else if (altos > 0 && nivel === "baixo") nivel = "moderado";
  const contagem = Object.fromEntries(
    (["critico", "alto", "moderado", "baixo", "informativo", "aprovado", "nao_verificado"] as ResultadoVerificacao[]).map((r) => [r, achados.filter((a) => a.resultado === r).length]),
  );
  return { pontuacao, nivel, verificavelPct: pesoTotal > 0 ? Math.round((100 * pesos) / pesoTotal) : 0, contagem };
}
