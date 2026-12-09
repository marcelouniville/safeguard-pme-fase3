// Leitura leiga de cada verificação do analisador de sites.
// `problema` é o título exibido quando a verificação não passa; `significa` explica o conceito.

export const SIGNIFICADOS: Record<string, { problema: string; significa: string }> = {
  https_disponivel: { problema: "Site sem conexão segura (HTTPS)", significa: "HTTPS criptografa o que trafega entre o visitante e o site, impedindo que terceiros leiam ou alterem os dados no caminho." },
  certificado_valido: { problema: "Certificado digital com problema", significa: "O certificado prova ao navegador que o site é mesmo quem diz ser. Vencido ou inválido, o navegador exibe alerta e o visitante fica exposto a sites falsos." },
  tls_negociado: { problema: "Protocolo de segurança desatualizado", significa: "TLS é o protocolo que faz a criptografia do HTTPS. Versões novas (1.2 e 1.3) corrigem falhas das antigas." },
  tls_antigo: { problema: "Versões antigas do TLS ainda aceitas", significa: "TLS 1.0 e 1.1 têm falhas conhecidas e foram descontinuados. Aceitá-los permite que uma conexão seja rebaixada para uma criptografia mais fraca." },
  redireciona_https: { problema: "Acesso por HTTP não é redirecionado para HTTPS", significa: "Quem digita o endereço sem \"https\" deveria ser levado automaticamente à versão segura. Sem isso, parte dos acessos acontece sem criptografia." },
  hsts: { problema: "Conexão segura não é obrigatória (HSTS ausente)", significa: "O HSTS instrui o navegador a usar sempre HTTPS neste site, mesmo que alguém tente forçar uma conexão sem criptografia." },
  csp: { problema: "Política de segurança de conteúdo não identificada", significa: "A CSP é uma lista de origens permitidas para scripts e outros recursos. Ela limita o estrago caso alguém consiga injetar código na página." },
  clickjacking: { problema: "Site pode ser embutido em páginas de terceiros", significa: "Sem esta proteção, outro site pode exibir o seu dentro de um quadro invisível e induzir o visitante a clicar em algo sem perceber." },
  nosniff: { problema: "Proteção contra interpretação de arquivos ausente", significa: "Este cabeçalho impede o navegador de \"adivinhar\" o tipo de um arquivo e executá-lo como script quando não deveria." },
  referrer: { problema: "Política de referência não definida", significa: "Controla quanto do endereço da página é enviado a outros sites quando o visitante clica num link, evitando vazar parâmetros internos." },
  permissions: { problema: "Permissões do navegador não restringidas", significa: "Permite desligar recursos que o site não usa (câmera, microfone, localização), reduzindo o que um código malicioso poderia acionar." },
  cookies: { problema: "Cookies sem atributos de segurança", significa: "Cookies guardam sessões de login. Os atributos Secure, HttpOnly e SameSite impedem que sejam roubados por scripts ou enviados sem criptografia." },
  versao_servidor: { problema: "Versão do software do servidor exposta", significa: "Informar a versão exata ajuda um atacante a procurar falhas conhecidas daquela versão." },
  gerador: { problema: "Plataforma e versão visíveis no código da página", significa: "A página informa qual sistema a gerou (ex.: CMS) e a versão. Isso facilita a busca automatizada por sites vulneráveis." },
  erros_listagem: { problema: "Listagem de arquivos ou erros técnicos expostos", significa: "Listas de arquivos e mensagens de erro detalhadas revelam a estrutura interna do site e podem expor arquivos que não deveriam ser públicos." },
  security_txt: { problema: "Sem canal para relato de vulnerabilidades", significa: "O arquivo security.txt diz a pesquisadores como avisar a empresa sobre uma falha encontrada. É uma boa prática, não um problema de segurança." },
  conteudo_misto: { problema: "Conteúdo carregado sem criptografia em página segura", significa: "Uma página HTTPS que carrega scripts ou imagens por HTTP perde parte da proteção: esses recursos podem ser trocados no caminho." },
  cors: { problema: "Compartilhamento entre origens permissivo", significa: "CORS define quais outros sites podem ler respostas deste. Liberado para qualquer origem junto com credenciais, permite que sites de terceiros leiam dados do usuário." },
  spf: { problema: "SPF ausente ou permissivo", significa: "O SPF lista os servidores autorizados a enviar e-mail em nome do domínio. Sem ele, fica mais fácil falsificar mensagens com o seu endereço." },
  dmarc: { problema: "DMARC ausente ou sem bloqueio", significa: "O DMARC diz aos provedores o que fazer com e-mails que falham no SPF/DKIM (rejeitar, isolar ou só monitorar). É a principal defesa contra golpes com o nome da empresa." },
  dkim: { problema: "Assinatura DKIM não identificada", significa: "O DKIM assina digitalmente os e-mails enviados, permitindo ao destinatário confirmar que a mensagem não foi alterada nem falsificada." },
  dnssec: { problema: "DNSSEC não habilitado", significa: "O DNSSEC assina as respostas do DNS, dificultando que alguém desvie visitantes para um servidor falso." },
  caa: { problema: "Autoridades certificadoras não restringidas (CAA)", significa: "O registro CAA define quais empresas podem emitir certificados para o domínio, reduzindo o risco de certificado emitido indevidamente." },
  safe_browsing: { problema: "Site aparece em lista de sites maliciosos", significa: "Listas de reputação (como o Google Safe Browsing) marcam sites com malware ou phishing. Estar nelas faz os navegadores bloquearem o acesso." },
};
