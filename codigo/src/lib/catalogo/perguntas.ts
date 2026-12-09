import type { Condicao, Contexto, Opcao, Pergunta, TipoPergunta } from "./tipos";

// Catálogo da versão 1 das regras. Valor de cada opção = maturidade de 0 a 1.
// "Não sei informar" nunca vale zero: é ponto não verificado e reduz a confiança.

const NAO_SEI: Opcao = { codigo: "nao_sei", rotulo: "Não sei informar", natureza: "nao_sei", valor: null };
const o = (codigo: string, rotulo: string, valor: number): Opcao => ({ codigo, rotulo, natureza: "pontua", valor });
const info = (codigo: string, rotulo: string, exclusiva = false): Opcao => ({
  codigo, rotulo, natureza: "informativa", valor: null, exclusiva,
});
const na = (codigo: string, rotulo: string): Opcao => ({ codigo, rotulo, natureza: "nao_aplica", valor: null });

interface Base {
  codigo: string;
  texto: string;
  explicacao: string;
  termo?: { nome: string; ajuda: string };
  condicao?: Condicao;
  icone?: string;
  obrigatoria?: boolean;
}
interface Pontuada extends Base {
  categoria: string;
  peso: number;
  contexto?: Contexto;
  opcoes: Opcao[];
  semNaoSei?: boolean;
}

let ordem = 0;
const lista: Pergunta[] = [];
let etapaAtual = 1;
function etapa(n: number) {
  etapaAtual = n;
  ordem = 0;
}

function pontuada(p: Pontuada) {
  lista.push({
    codigo: p.codigo, etapa: etapaAtual, categoria: p.categoria, tipo: "unica", texto: p.texto,
    explicacao: p.explicacao, termo: p.termo, peso: p.peso, contexto: p.contexto, condicao: p.condicao,
    obrigatoria: p.obrigatoria ?? true, ordem: ++ordem, icone: p.icone,
    opcoes: p.semNaoSei ? p.opcoes : [...p.opcoes, NAO_SEI],
  });
}

function perfil(p: Base & { tipo?: TipoPergunta; opcoes?: Opcao[]; naoSei?: boolean }) {
  const opcoes = p.opcoes ?? [];
  lista.push({
    codigo: p.codigo, etapa: etapaAtual, categoria: null, tipo: p.tipo ?? "unica", texto: p.texto,
    explicacao: p.explicacao, termo: p.termo, peso: 0, condicao: p.condicao,
    obrigatoria: p.obrigatoria ?? true, ordem: ++ordem, icone: p.icone,
    opcoes: p.naoSei ? [...opcoes, NAO_SEI] : opcoes,
  });
}

/** Escala padrão Sim / Parcialmente / Não, com os rótulos de cada pergunta. */
const sim = (rotulo = "Sim") => o("sim", rotulo, 1);
const parcial = (rotulo = "Parcialmente", valor = 0.5) => o("parcial", rotulo, valor);
const nao = (rotulo = "Não") => o("nao", rotulo, 0);

// ---------------------------------------------------------------- Etapa 1 — Perfil
etapa(1);
perfil({ codigo: "empresa_nome", tipo: "texto", texto: "Qual é o nome da empresa?", icone: "Building2",
  explicacao: "Usado só para identificar o diagnóstico e o relatório." });
perfil({ codigo: "segmento", texto: "Qual é o segmento de atuação?", icone: "Briefcase",
  explicacao: "Ajuda a contextualizar as recomendações. Não altera a pontuação.",
  opcoes: [info("comercio", "Comércio e varejo"), info("servicos", "Serviços"), info("industria", "Indústria"),
    info("saude", "Saúde"), info("educacao", "Educação"), info("financeiro", "Financeiro e contábil"),
    info("juridico", "Jurídico"), info("tecnologia", "Tecnologia"), info("construcao", "Construção e imobiliário"),
    info("agro", "Agronegócio"), info("logistica", "Transporte e logística"), info("outro", "Outro")] });
perfil({ codigo: "colaboradores", texto: "Quantos colaboradores a empresa tem?", icone: "Users",
  explicacao: "Considere todas as pessoas que usam computador, celular ou sistemas da empresa.",
  opcoes: [info("ate5", "1 a 5"), info("6a20", "6 a 20"), info("21a50", "21 a 50"), info("51a100", "51 a 100"),
    info("101a250", "101 a 250"), info("251a500", "251 a 500"), info("mais500", "Mais de 500")] });
perfil({ codigo: "computadores", texto: "Quantos computadores e notebooks, aproximadamente?", icone: "Monitor",
  explicacao: "Uma estimativa basta. Serve para dimensionar custos de licenças e equipamentos.",
  opcoes: [info("ate5", "1 a 5"), info("6a20", "6 a 20"), info("21a50", "21 a 50"), info("51a100", "51 a 100"),
    info("101a250", "101 a 250"), info("mais250", "Mais de 250")], naoSei: true });
perfil({ codigo: "unidades", texto: "Quantas unidades ou filiais?", icone: "MapPin",
  explicacao: "Locais físicos diferentes que usam os sistemas da empresa.",
  opcoes: [info("1", "Apenas uma"), info("2a3", "2 a 3"), info("4a10", "4 a 10"), info("mais10", "Mais de 10")] });
perfil({ codigo: "remoto", texto: "Há colaboradores trabalhando remotamente?", icone: "House",
  explicacao: "Trabalho de casa ou de fora da empresa, mesmo que só alguns dias por semana.",
  opcoes: [info("nao", "Não"), info("alguns", "Sim, alguns"), info("maioria", "Sim, a maioria"),
    info("todos", "Todos trabalham remotamente")], naoSei: true });
perfil({ codigo: "ti_interna", texto: "A empresa tem equipe interna de TI?", icone: "Wrench",
  explicacao: "Pessoas contratadas pela empresa para cuidar de computadores, rede e sistemas.",
  opcoes: [info("sim", "Sim"), info("uma_pessoa", "Uma pessoa acumula essa função"), info("nao", "Não")] });
perfil({ codigo: "ti_terceirizada", texto: "A empresa contrata uma empresa terceirizada de TI?", icone: "Handshake",
  explicacao: "Um fornecedor que presta suporte técnico de forma contínua ou sob demanda.",
  opcoes: [info("continuo", "Sim, com contrato contínuo"), info("demanda", "Sim, só quando há problema"),
    info("nao", "Não")], naoSei: true });
perfil({ codigo: "dependencia", texto: "Quanto as atividades dependem de tecnologia?", icone: "Cpu",
  explicacao: "Pense em vendas, atendimento, emissão de notas, agenda e comunicação.",
  opcoes: [info("baixa", "Pouco: dá para trabalhar sem ela"), info("media", "Moderadamente"),
    info("alta", "Muito: quase tudo passa pelos sistemas"), info("total", "Totalmente")] });
perfil({ codigo: "dados_sensiveis", tipo: "multipla", texto: "Que tipo de informação a empresa guarda?", icone: "FileLock2",
  explicacao: "Marque todos que se aplicam. Quanto mais sensíveis os dados, maior o impacto de um vazamento.",
  opcoes: [info("pessoais", "Dados pessoais de clientes (nome, CPF, endereço)"),
    info("financeiros", "Dados financeiros ou bancários"), info("saude", "Dados de saúde"),
    info("confidenciais", "Contratos, projetos ou segredos comerciais"),
    info("funcionarios", "Dados de funcionários (RH, folha)"),
    info("nenhum", "Nenhum desses", true), { ...NAO_SEI, exclusiva: true }] });
perfil({ codigo: "impacto_parada", texto: "Se os sistemas da sua empresa parassem de funcionar hoje, qual seria o impacto?",
  icone: "Activity", explicacao: "Esta resposta define o peso dos riscos de continuidade, como backup e energia.",
  opcoes: [info("baixo", "Baixo impacto"), info("parcial", "Conseguiríamos continuar trabalhando parcialmente"),
    info("grande", "Grande parte das operações seria interrompida"), info("para", "A empresa praticamente pararia")],
  naoSei: true });

// ------------------------------------------------- Etapa 2 — Servidores e armazenamento
etapa(2);
perfil({ codigo: "servidor_proprio", texto: "Sua empresa possui um servidor próprio?", icone: "Server",
  explicacao: "Um servidor é um computador ou equipamento usado para guardar arquivos, sistemas e informações compartilhadas entre os colaboradores.",
  opcoes: [info("fisico", "Sim, temos um servidor físico na empresa"), info("nuvem", "Sim, utilizamos servidores em nuvem"),
    info("ambos", "Utilizamos servidores físicos e em nuvem"), info("nao", "Não possuímos servidores")], naoSei: true });
perfil({ codigo: "servicos_nuvem", texto: "A empresa usa serviços em nuvem no dia a dia?", icone: "Cloud",
  explicacao: "Por exemplo: e-mail profissional, armazenamento de arquivos online ou sistemas acessados pelo navegador.",
  termo: { nome: "nuvem", ajuda: "Serviços que rodam em computadores de um fornecedor e são acessados pela internet. A empresa não precisa manter o equipamento, mas continua responsável por senhas e permissões." },
  opcoes: [info("muito", "Sim, para quase tudo"), info("alguns", "Sim, para alguns serviços"), info("nao", "Não")],
  naoSei: true });
pontuada({ codigo: "arquivos_centralizados", categoria: "infraestrutura", peso: 2, icone: "FolderTree",
  texto: "Os arquivos da empresa ficam centralizados?",
  explicacao: "Centralizado é quando os documentos ficam em um servidor ou serviço de nuvem organizado, e não espalhados pelos computadores de cada pessoa.",
  opcoes: [sim("Sim, em servidor ou nuvem organizados"), parcial("Parte sim, parte nos computadores"),
    nao("Não, cada um guarda no próprio computador")] });
perfil({ codigo: "compartilhamento", texto: "Os computadores acessam pastas ou arquivos compartilhados?", icone: "Share2",
  explicacao: "Pastas na rede ou na nuvem que várias pessoas abrem e editam.",
  opcoes: [info("sim", "Sim"), info("nao", "Não")], naoSei: true });
pontuada({ codigo: "controle_acesso_arquivos", categoria: "acessos", peso: 3, icone: "FolderLock",
  texto: "Existe controle de quem acessa cada pasta ou arquivo?",
  explicacao: "Controle de acesso é garantir que cada pessoa veja só os arquivos de que precisa para o seu trabalho.",
  condicao: { alguma: [{ pergunta: "compartilhamento", em: ["sim", "nao_sei"] },
    { pergunta: "arquivos_centralizados", em: ["sim", "parcial"] }] },
  opcoes: [sim("Sim, cada um acessa só o necessário"), parcial("Há algum controle, mas não em tudo"),
    nao("Não, todos acessam tudo")] });
pontuada({ codigo: "atualizacao_servidores", categoria: "infraestrutura", peso: 3, icone: "RefreshCw",
  texto: "Os servidores recebem atualizações de segurança regularmente?",
  explicacao: "Atualizações corrigem falhas que criminosos já conhecem e exploram.",
  condicao: { todas: [{ pergunta: "servidor_proprio", em: ["fisico", "ambos", "nao_sei"] }] },
  opcoes: [sim("Sim, com rotina definida"), parcial("De vez em quando"), nao("Não são atualizados")] });
pontuada({ codigo: "local_servidor", categoria: "infraestrutura", peso: 1.5, icone: "DoorClosed",
  texto: "O servidor fica em um local fechado, com acesso restrito?",
  explicacao: "Um servidor em local de passagem pode ser desligado, danificado ou levado por engano.",
  condicao: { todas: [{ pergunta: "servidor_proprio", em: ["fisico", "ambos"] }] },
  opcoes: [sim("Sim, em sala ou rack fechado"), parcial("Fica em local reservado, mas sem tranca"),
    nao("Não, fica em área comum")] });
pontuada({ codigo: "nobreak", categoria: "continuidade", peso: 2, contexto: "continuidade", icone: "BatteryCharging",
  texto: "Existe nobreak para manter equipamentos essenciais funcionando durante quedas de energia?",
  explicacao: "O nobreak segura a energia por alguns minutos, evitando desligamentos bruscos que corrompem dados e danificam equipamentos.",
  termo: { nome: "nobreak", ajuda: "Equipamento com bateria que mantém servidores, roteadores e computadores ligados durante quedas ou oscilações de energia." },
  condicao: { alguma: [{ pergunta: "servidor_proprio", em: ["fisico", "ambos", "nao_sei"] },
    { pergunta: "dependencia", em: ["alta", "total"] }] },
  opcoes: [sim("Sim, nos equipamentos essenciais"), parcial("Só em alguns"), nao("Não")] });
pontuada({ codigo: "responsavel_manutencao", categoria: "infraestrutura", peso: 2, icone: "UserCog",
  texto: "Existe alguém responsável pela manutenção dos equipamentos e sistemas?",
  explicacao: "Pode ser alguém da equipe ou um fornecedor, desde que a responsabilidade esteja definida.",
  opcoes: [sim("Sim, responsabilidade definida"), parcial("Alguém resolve quando dá problema"), nao("Não")] });

// ---------------------------------------------------------------- Etapa 3 — Rede
etapa(3);
pontuada({ codigo: "firewall", categoria: "rede", peso: 3, icone: "Shield",
  texto: "Sua empresa possui um firewall dedicado?",
  explicacao: "Um firewall funciona como uma barreira de proteção entre a rede da empresa e a internet, ajudando a controlar conexões e impedir acessos indesejados.",
  termo: { nome: "firewall", ajuda: "Equipamento ou serviço que filtra o tráfego entre a rede interna e a internet, bloqueando conexões não autorizadas." },
  opcoes: [o("dedicado", "Sim, possuímos uma solução dedicada", 1), o("roteador", "Utilizamos apenas a proteção do roteador", 0.4),
    o("terceiros", "Utilizamos uma solução gerenciada por terceiros", 0.9), o("nao", "Não possuímos", 0)] });
pontuada({ codigo: "wifi_senha", categoria: "rede", peso: 3, icone: "Wifi",
  texto: "Como a rede Wi-Fi da empresa é protegida?",
  explicacao: "Uma senha fraca ou antiga permite que alguém de fora da empresa entre na rede interna.",
  termo: { nome: "WPA2 / WPA3", ajuda: "Padrões atuais de criptografia do Wi-Fi. Aparecem nas configurações do roteador. Padrões antigos, como WEP, são facilmente quebrados." },
  opcoes: [o("forte", "Senha forte com WPA2 ou WPA3", 1), o("fraca", "Tem senha, mas é simples ou antiga", 0.4),
    o("aberta", "A rede não tem senha", 0), na("sem_wifi", "Não temos Wi-Fi")] });
pontuada({ codigo: "wifi_visitantes", categoria: "rede", peso: 2, icone: "UsersRound",
  texto: "Visitantes usam uma rede Wi-Fi separada da rede da empresa?",
  explicacao: "Separar as redes impede que o aparelho de um visitante enxergue computadores e servidores internos.",
  condicao: { todas: [{ pergunta: "wifi_senha", naoEm: ["sem_wifi"] }] },
  opcoes: [o("separada", "Sim, rede separada", 1), o("mesma", "Não, usam a mesma rede", 0),
    na("nao_oferece", "Não oferecemos Wi-Fi a visitantes")] });
pontuada({ codigo: "senha_roteador", categoria: "rede", peso: 2.5, icone: "Router",
  texto: "A senha padrão do roteador e dos equipamentos de rede foi trocada?",
  explicacao: "Senhas de fábrica são públicas e estão em listas usadas em ataques automatizados.",
  opcoes: [sim("Sim, todas"), parcial("Algumas"), nao("Não")] });
pontuada({ codigo: "equipamentos_rede_atualizados", categoria: "rede", peso: 2, icone: "RefreshCw",
  texto: "Roteador, firewall e demais equipamentos de rede recebem atualizações?",
  explicacao: "Equipamentos de rede também têm falhas corrigidas por atualizações do fabricante.",
  opcoes: [sim("Sim, regularmente"), parcial("Raramente"), nao("Nunca foram atualizados")] });
pontuada({ codigo: "controle_dispositivos", categoria: "rede", peso: 1.5, icone: "Smartphone",
  texto: "A empresa controla quais dispositivos se conectam à rede interna?",
  explicacao: "Celulares pessoais e equipamentos desconhecidos na rede interna aumentam a superfície de ataque.",
  opcoes: [sim("Sim, só equipamentos autorizados"), parcial("Em parte"), nao("Não, qualquer um conecta")] });
pontuada({ codigo: "acesso_remoto", categoria: "rede", peso: 4, contexto: "remoto", icone: "Globe",
  texto: "Como os colaboradores acessam os sistemas da empresa de fora dela?",
  explicacao: "O acesso remoto mal protegido é uma das principais portas de entrada de sequestro de dados.",
  termo: { nome: "VPN", ajuda: "Rede privada virtual: um túnel cifrado entre o computador do colaborador e a rede da empresa. Com autenticação em dois fatores, impede que uma senha vazada basta para entrar." },
  condicao: { alguma: [{ pergunta: "remoto", naoEm: ["nao"] }, { pergunta: "unidades", naoEm: ["1"] }] },
  opcoes: [o("vpn", "VPN ou solução segura com autenticação em dois fatores", 1),
    o("ferramenta", "Programa de acesso remoto protegido só por senha", 0.4),
    o("exposto", "Os sistemas ficam abertos direto na internet", 0),
    na("nao_ha", "Não há acesso remoto aos sistemas internos"),
    na("so_nuvem", "Só usamos serviços em nuvem, sem sistemas internos")] });
pontuada({ codigo: "monitoramento_rede", categoria: "rede", peso: 1.5, icone: "Radar",
  texto: "Existe monitoramento de atividades suspeitas na rede?",
  explicacao: "Monitorar permite perceber uma invasão em andamento antes que ela cause dano.",
  opcoes: [sim("Sim, com alertas"), parcial("Só olhamos quando há problema"), nao("Não")] });

// ---------------------------------------------------- Etapa 4 — Computadores
etapa(4);
pontuada({ codigo: "antivirus", categoria: "dispositivos", peso: 3.5, icone: "ShieldCheck",
  texto: "Os computadores têm antivírus ou proteção corporativa?",
  explicacao: "A proteção corporativa é gerenciada de um painel central, que mostra quais máquinas estão protegidas e alerta sobre ameaças.",
  termo: { nome: "proteção corporativa (EDR)", ajuda: "EDR é a sigla em inglês para detecção e resposta em computadores: um antivírus mais completo, que observa comportamentos suspeitos e permite isolar uma máquina infectada à distância." },
  opcoes: [o("corporativa", "Proteção corporativa gerenciada em todos", 1), o("todos", "Antivírus comum em todos", 0.75),
    o("alguns", "Só em alguns computadores", 0.3), o("nao", "Não", 0)] });
pontuada({ codigo: "atualizacao_so", categoria: "dispositivos", peso: 3.5, icone: "RefreshCw",
  texto: "O sistema operacional dos computadores é atualizado?",
  explicacao: "O sistema operacional é o Windows, macOS ou Linux. Atualizações fecham falhas exploradas por vírus.",
  opcoes: [sim("Sim, automaticamente em todos"), parcial("Na maioria", 0.6), nao("Raramente ou nunca")] });
pontuada({ codigo: "so_sem_suporte", categoria: "dispositivos", peso: 3, icone: "CircleAlert",
  texto: "Algum computador usa sistema sem suporte de segurança?",
  explicacao: "Sistemas sem suporte, como Windows 7, 8.1 ou o Windows 10 sem atualizações estendidas, não recebem mais correções de segurança.",
  opcoes: [o("nenhum", "Não, todos têm suporte", 1), o("alguns", "Sim, alguns", 0.3), o("muitos", "Sim, vários", 0)] });
pontuada({ codigo: "instalacao_programas", categoria: "dispositivos", peso: 2, icone: "Download",
  texto: "Os colaboradores podem instalar programas sem autorização?",
  explicacao: "Programas baixados sem controle são uma via comum de vírus e de programas piratas com códigos maliciosos.",
  opcoes: [o("autorizacao", "Não, é preciso autorização", 1), o("alguns", "Alguns podem", 0.5), o("livre", "Sim, todos instalam livremente", 0)] });
pontuada({ codigo: "permissoes_admin", categoria: "dispositivos", peso: 3, icone: "UserCheck",
  texto: "Os usuários comuns têm permissão de administrador nos computadores?",
  explicacao: "Quem usa o computador no dia a dia sem ser administrador limita o estrago que um vírus consegue fazer.",
  termo: { nome: "permissão de administrador", ajuda: "Nível de acesso que permite instalar programas e mudar configurações do sistema. Deve ficar restrito a quem cuida da TI." },
  opcoes: [o("nao", "Não, só a TI é administradora", 1), o("alguns", "Alguns usuários são", 0.5), o("todos", "Sim, todos são", 0)] });
pontuada({ codigo: "gestao_central", categoria: "dispositivos", peso: 1.5, icone: "LayoutDashboard",
  texto: "Os computadores são monitorados de forma centralizada?",
  explicacao: "Um painel central mostra quais máquinas estão desatualizadas ou sem proteção, sem precisar olhar uma a uma.",
  condicao: { todas: [{ pergunta: "computadores", naoEm: ["ate5"] }] },
  opcoes: [sim("Sim"), parcial("Em parte"), nao("Não")] });
pontuada({ codigo: "bloqueio_tela", categoria: "dispositivos", peso: 1.5, icone: "Lock",
  texto: "Os computadores bloqueiam a tela sozinhos e pedem senha para voltar?",
  explicacao: "Evita que alguém use um computador deixado aberto na mesa.",
  opcoes: [sim("Sim, em todos"), parcial("Em alguns"), nao("Não")] });
pontuada({ codigo: "criptografia", categoria: "dispositivos", peso: 2.5, contexto: "dados", icone: "HardDrive",
  texto: "Notebooks e celulares da empresa têm o armazenamento criptografado?",
  explicacao: "Com criptografia, um notebook perdido ou roubado não expõe os arquivos que estão nele.",
  termo: { nome: "criptografia", ajuda: "Transforma os dados em um formato ilegível sem a senha. No Windows aparece como BitLocker; no Mac, como FileVault. Celulares modernos costumam vir com ela ativa." },
  opcoes: [sim("Sim, em todos"), parcial("Em alguns"), nao("Não"), na("sem_portateis", "Não usamos notebooks nem celulares corporativos")] });
pontuada({ codigo: "perda_roubo", categoria: "dispositivos", peso: 1.5, icone: "PackageX",
  texto: "Existe um procedimento em caso de perda ou roubo de equipamento?",
  explicacao: "Por exemplo: trocar senhas, bloquear o aparelho à distância e avisar quem precisa saber.",
  opcoes: [sim("Sim, definido"), parcial("Informal"), nao("Não")] });

// ------------------------------------------------------- Etapa 5 — Backup
etapa(5);
pontuada({ codigo: "recuperacao_total", categoria: "backup", peso: 4, contexto: "continuidade", icone: "LifeBuoy",
  texto: "Se todos os arquivos da sua empresa fossem perdidos hoje, seria possível recuperá-los?",
  explicacao: "Possuir backup não significa necessariamente estar preparado para recuperar os dados. A pergunta é sobre a recuperação, não sobre a cópia.",
  opcoes: [o("seguro", "Sim, com segurança", 1), o("parcial", "Sim, mas perderíamos algumas informações", 0.6),
    o("talvez", "Talvez, nunca realizamos um teste", 0.3), o("nao", "Não conseguiríamos recuperar", 0)] });
pontuada({ codigo: "faz_backup", categoria: "backup", peso: 5, contexto: "continuidade", icone: "DatabaseBackup",
  texto: "A empresa realiza backups?",
  explicacao: "Backup é uma cópia de segurança dos arquivos e sistemas, guardada separada do original.",
  termo: { nome: "backup", ajuda: "Cópia de segurança dos dados. Só cumpre o papel se for feita com frequência, ficar em outro lugar e puder ser restaurada." },
  opcoes: [sim("Sim, de tudo o que é importante"), parcial("Só de parte dos dados"), nao("Não")] });
const temBackup: Condicao = { todas: [{ pergunta: "faz_backup", naoEm: ["nao"] }] };
pontuada({ codigo: "frequencia_backup", categoria: "backup", peso: 3, contexto: "continuidade", icone: "CalendarClock",
  texto: "Com qual frequência os backups são realizados?", condicao: temBackup,
  explicacao: "A frequência define quanto trabalho se perde: com backup semanal, pode-se perder uma semana inteira.",
  opcoes: [o("diaria", "Diariamente ou mais", 1), o("semanal", "Semanalmente", 0.7), o("mensal", "Mensalmente", 0.3),
    o("sem_regra", "Sem frequência definida", 0.1)] });
pontuada({ codigo: "backup_automatico", categoria: "backup", peso: 2.5, icone: "Bot",
  texto: "O backup é automático ou manual?", condicao: temBackup,
  explicacao: "Backup manual depende de alguém lembrar, e costuma falhar justamente quando mais se precisa.",
  opcoes: [o("automatico", "Automático", 1), o("misto", "Parte automático, parte manual", 0.6), o("manual", "Manual", 0.3)] });
pontuada({ codigo: "local_backup", categoria: "backup", peso: 3, icone: "Archive",
  texto: "Onde os backups são armazenados?", condicao: temBackup,
  explicacao: "Uma cópia no mesmo computador ou servidor some junto com o original em caso de falha ou ataque.",
  opcoes: [o("varios", "Em mais de um local (por exemplo, nuvem e HD)", 1), o("nuvem", "Em serviço de nuvem", 0.8),
    o("hd", "Em HD externo ou pendrive", 0.5), o("mesmo", "No mesmo servidor ou computador", 0.1)] });
pontuada({ codigo: "copia_externa", categoria: "backup", peso: 3.5, contexto: "continuidade", icone: "Building",
  texto: "Existe uma cópia fora da empresa?", condicao: temBackup,
  explicacao: "Protege contra incêndio, roubo, enchente ou qualquer evento que atinja o local físico.",
  opcoes: [sim(), nao()] });
pontuada({ codigo: "copia_isolada", categoria: "backup", peso: 4, contexto: "continuidade", icone: "ShieldOff",
  texto: "Existe uma cópia isolada ou protegida contra alterações indevidas?", condicao: temBackup,
  explicacao: "No sequestro de dados, os criminosos procuram e apagam os backups que conseguem alcançar pela rede.",
  termo: { nome: "cópia isolada ou imutável", ajuda: "Cópia que ninguém consegue apagar ou alterar por um período, ou que fica desconectada da rede. É a defesa mais eficaz contra ransomware." },
  opcoes: [sim(), nao()] });
pontuada({ codigo: "teste_restauracao", categoria: "backup", peso: 4, contexto: "continuidade", icone: "FlaskConical",
  texto: "A empresa já testou a recuperação dos arquivos?", condicao: temBackup,
  explicacao: "Só um teste mostra se o backup está completo e quanto tempo leva para voltar a trabalhar.",
  opcoes: [o("recente", "Sim, nos últimos 6 meses", 1), o("antigo", "Sim, há mais tempo", 0.4), o("nunca", "Nunca testamos", 0)] });
pontuada({ codigo: "procedimento_recuperacao", categoria: "continuidade", peso: 2.5, contexto: "continuidade", icone: "ListChecks",
  texto: "Existe um procedimento para recuperar os dados após um incidente?",
  explicacao: "Um passo a passo escrito evita improviso na hora da crise: quem faz, em que ordem e o que restaurar primeiro.",
  opcoes: [sim("Sim, documentado"), parcial("Só informal, na cabeça de alguém"), nao("Não")] });

// ------------------------------------------------------- Etapa 6 — Acessos
etapa(6);
pontuada({ codigo: "contas_individuais", categoria: "acessos", peso: 4, icone: "User",
  texto: "Cada pessoa usa uma conta própria nos sistemas?",
  explicacao: "Contas individuais permitem saber quem fez o quê e retirar o acesso de uma pessoa sem afetar as outras.",
  opcoes: [sim("Sim, em todos os sistemas"), parcial("Na maioria"), nao("Não, há contas compartilhadas")] });
pontuada({ codigo: "senhas_compartilhadas", categoria: "acessos", peso: 3.5, icone: "Users",
  texto: "Os colaboradores compartilham senhas entre si?",
  explicacao: "Senha compartilhada vira senha conhecida por ex-funcionários e difícil de trocar.",
  opcoes: [o("nunca", "Nunca", 1), o("as_vezes", "Às vezes", 0.4), o("frequente", "Frequentemente", 0)] });
pontuada({ codigo: "mfa_sistemas", categoria: "acessos", peso: 4.5, icone: "Smartphone",
  texto: "A autenticação em dois fatores está ativa nos sistemas principais?",
  explicacao: "Além da senha, o sistema pede um código no celular. Uma senha vazada deixa de ser suficiente para invadir a conta.",
  termo: { nome: "autenticação em dois fatores", ajuda: "Também chamada de 2FA ou MFA. Combina algo que você sabe (senha) com algo que você tem (celular ou chave física)." },
  opcoes: [sim("Sim, em todos os principais"), parcial("Em alguns"), nao("Não")] });
pontuada({ codigo: "politica_senhas", categoria: "acessos", peso: 2, icone: "FileKey",
  texto: "Existe uma política de senhas?",
  explicacao: "Regras simples: tamanho mínimo, não reutilizar senhas e trocar quando houver suspeita de vazamento.",
  opcoes: [sim("Sim, escrita e comunicada"), parcial("Só orientação informal"), nao("Não")] });
pontuada({ codigo: "gerenciador_senhas", categoria: "acessos", peso: 2, icone: "Vault",
  texto: "A equipe usa um gerenciador de senhas?",
  explicacao: "O gerenciador guarda senhas longas e diferentes para cada serviço; a pessoa só memoriza uma.",
  termo: { nome: "gerenciador de senhas", ajuda: "Aplicativo que cria e guarda senhas de forma cifrada. Substitui planilhas, papéis e senhas repetidas." },
  opcoes: [sim("Sim, um gerenciador da empresa"), parcial("Alguns usam por conta própria", 0.4), nao("Não")] });
pontuada({ codigo: "acesso_por_funcao", categoria: "acessos", peso: 3, icone: "Network",
  texto: "Cada colaborador tem acesso apenas ao que precisa para a sua função?",
  explicacao: "É o princípio do menor privilégio: se uma conta for invadida, o estrago fica limitado.",
  opcoes: [sim(), parcial(), nao("Não, quase todos acessam tudo")] });
pontuada({ codigo: "desligamento", categoria: "acessos", peso: 4, icone: "UserMinus",
  texto: "Quando alguém deixa a empresa, os acessos são removidos?",
  explicacao: "Contas de ex-funcionários ativas são uma causa frequente de vazamentos e acessos indevidos.",
  opcoes: [o("mesmo_dia", "Sim, no mesmo dia", 1), o("dias", "Sim, em alguns dias", 0.5), o("nem_sempre", "Nem sempre", 0)] });
pontuada({ codigo: "revisao_permissoes", categoria: "acessos", peso: 2, icone: "ScanSearch",
  texto: "As permissões de acesso são revisadas periodicamente?",
  explicacao: "Com o tempo as pessoas mudam de função e acumulam acessos que não usam mais.",
  opcoes: [sim("Sim, periodicamente"), parcial("Eventualmente", 0.4), nao("Nunca")] });
pontuada({ codigo: "contas_admin_separadas", categoria: "acessos", peso: 2.5, icone: "UserCog",
  texto: "Quem administra os sistemas usa uma conta separada para isso?",
  explicacao: "A conta administrativa só deve ser usada para administrar, e não para ler e-mails ou navegar.",
  opcoes: [sim(), nao(), na("nao_aplica", "Não há contas administrativas")] });

// ------------------------------------------------------- Etapa 7 — E-mail
etapa(7);
pontuada({ codigo: "email_corporativo", categoria: "email", peso: 2, icone: "AtSign",
  texto: "A empresa utiliza e-mail corporativo?",
  explicacao: "E-mail com o domínio da empresa, em serviço profissional, permite controlar contas e ativar proteções.",
  opcoes: [o("profissional", "Sim, com domínio próprio em serviço profissional", 1),
    o("dominio", "Domínio próprio, mas sem gestão centralizada", 0.6),
    o("gratuito", "Usamos contas gratuitas pessoais", 0.2)] });
pontuada({ codigo: "antispam", categoria: "email", peso: 2.5, icone: "Filter",
  texto: "Existe proteção contra spam e mensagens maliciosas?",
  explicacao: "Filtros barram boa parte dos golpes antes de chegarem à caixa de entrada.",
  opcoes: [sim("Sim, filtro ativo"), parcial("Só o filtro básico do provedor"), nao("Não")] });
pontuada({ codigo: "mfa_email", categoria: "email", peso: 4.5, icone: "MailCheck",
  texto: "Existe autenticação em dois fatores no e-mail?",
  explicacao: "O e-mail recupera senhas de quase todos os outros sistemas. Uma conta de e-mail invadida abre as demais.",
  opcoes: [sim("Sim, em todas as contas"), parcial("Em algumas"), nao("Não")] });
pontuada({ codigo: "treinamento_golpes", categoria: "email", peso: 3, icone: "GraduationCap",
  texto: "Os colaboradores recebem treinamento sobre golpes digitais?",
  explicacao: "Phishing é o e-mail ou mensagem falsa que imita bancos, fornecedores ou a própria empresa.",
  termo: { nome: "phishing", ajuda: "Golpe em que o criminoso se passa por alguém confiável para obter senhas, dados ou pagamentos." },
  opcoes: [sim("Sim, periodicamente"), parcial("Já tiveram uma orientação"), nao("Nunca")] });
pontuada({ codigo: "procedimento_suspeitos", categoria: "email", peso: 2, icone: "SearchCheck",
  texto: "Existe um procedimento para identificar e tratar e-mails suspeitos?",
  explicacao: "Por exemplo: conferir o remetente, não clicar em links inesperados e avisar alguém antes de abrir.",
  opcoes: [sim("Sim"), parcial("Informal"), nao("Não")] });
pontuada({ codigo: "confirmacao_pagamentos", categoria: "email", peso: 4.5, contexto: "financeiro", icone: "BadgeDollarSign",
  texto: "Há confirmação adicional para pagamentos e alteração de dados bancários?",
  explicacao: "Golpes de boleto e de troca de conta bancária são confirmados por um segundo canal, como telefone conhecido.",
  opcoes: [sim("Sim, sempre por outro canal"), parcial("Às vezes", 0.4), nao("Não"),
    na("nao_aplica", "A empresa não faz pagamentos ou transferências digitais")] });
perfil({ codigo: "tentativas_fraude", texto: "A empresa já enfrentou tentativas de fraude digital?", icone: "Siren",
  explicacao: "Informação de contexto: aumenta a prioridade das recomendações contra golpes.",
  opcoes: [info("sim", "Sim"), info("nao", "Não que saibamos")], naoSei: true });
pontuada({ codigo: "canal_incidentes", categoria: "gestao", peso: 1.5, icone: "Megaphone",
  texto: "Existe um canal para comunicar incidentes de segurança?",
  explicacao: "Quem desconfia de algo precisa saber a quem avisar, sem medo de ser culpado.",
  opcoes: [sim(), parcial("Informal"), nao()] });

// ------------------------------------------- Etapa 8 — Gestão e proteção de dados
etapa(8);
const guardaDadosPessoais: Condicao = { alguma: [{ pergunta: "dados_sensiveis", em: ["pessoais", "saude", "funcionarios", "financeiros", "nao_sei"] }] };
pontuada({ codigo: "politica_seguranca", categoria: "gestao", peso: 2.5, icone: "ScrollText",
  texto: "Existe uma política interna de segurança da informação?",
  explicacao: "Documento curto com as regras básicas: uso de equipamentos, senhas, e-mail e o que fazer em incidentes.",
  opcoes: [sim("Sim, escrita e comunicada"), parcial("Existe, mas pouca gente conhece"), nao()] });
pontuada({ codigo: "responsavel_incidentes", categoria: "continuidade", peso: 3, icone: "UserRoundCheck",
  texto: "Existe um responsável por incidentes digitais?",
  explicacao: "Alguém que coordena a resposta: isolar o problema, acionar fornecedores e comunicar quem precisa.",
  opcoes: [sim("Sim, definido"), parcial("Depende de quem estiver disponível"), nao()] });
pontuada({ codigo: "inventario", categoria: "gestao", peso: 2, icone: "ClipboardList",
  texto: "A empresa controla os equipamentos e programas que utiliza?",
  explicacao: "Não dá para proteger o que não se sabe que existe. Um inventário simples já resolve.",
  opcoes: [sim("Sim, com inventário atualizado"), parcial("Em parte"), nao()] });
pontuada({ codigo: "avaliacoes_periodicas", categoria: "gestao", peso: 1.5, icone: "CalendarCheck",
  texto: "São feitas avaliações periódicas de segurança?",
  explicacao: "Como este diagnóstico, revisões regulares mostram se as melhorias se mantêm.",
  opcoes: [sim("Sim, ao menos uma vez por ano"), parcial("Raramente", 0.4), nao("Nunca")] });
pontuada({ codigo: "treinamento_geral", categoria: "gestao", peso: 2, icone: "Presentation",
  texto: "Os funcionários recebem treinamento em segurança da informação?",
  explicacao: "Vai além de golpes: uso de senhas, cuidado com dados de clientes e o que fazer ao suspeitar de algo.",
  opcoes: [sim("Sim, inclusive na admissão"), parcial("Ocasionalmente"), nao()] });
pontuada({ codigo: "acesso_dados_pessoais", categoria: "dados", peso: 3.5, contexto: "dados", icone: "FileLock",
  texto: "O acesso a informações pessoais de clientes e funcionários é restrito?",
  explicacao: "Só quem precisa trabalhar com esses dados deve conseguir abri-los.", condicao: guardaDadosPessoais,
  opcoes: [sim("Sim, restrito a quem precisa"), parcial("Em parte"), nao("Não, qualquer um acessa")] });
pontuada({ codigo: "mapeamento_dados", categoria: "dados", peso: 2.5, contexto: "dados", icone: "Map",
  texto: "A empresa sabe quais dados pessoais guarda, onde ficam e para quê?",
  explicacao: "Esse mapeamento é o ponto de partida das boas práticas da LGPD.", condicao: guardaDadosPessoais,
  termo: { nome: "LGPD", ajuda: "Lei Geral de Proteção de Dados (Lei 13.709/2018). Define regras para coletar, usar, guardar e descartar dados pessoais." },
  opcoes: [sim("Sim, está documentado"), parcial("Temos uma ideia geral"), nao()] });
pontuada({ codigo: "encarregado_dados", categoria: "dados", peso: 1.5, icone: "IdCard",
  texto: "Há uma pessoa responsável pelas questões de privacidade e proteção de dados?",
  explicacao: "A LGPD prevê a figura do encarregado, que atende titulares de dados e a autoridade nacional.", condicao: guardaDadosPessoais,
  opcoes: [sim(), parcial("Alguém cuida informalmente"), nao()] });
pontuada({ codigo: "resposta_vazamento", categoria: "dados", peso: 2.5, contexto: "dados", icone: "Siren",
  texto: "A empresa sabe o que fazer se dados pessoais vazarem?",
  explicacao: "Inclui conter o vazamento, avaliar o risco aos titulares e, quando necessário, comunicar a autoridade e os afetados.", condicao: guardaDadosPessoais,
  opcoes: [sim("Sim, há um procedimento"), parcial("Mais ou menos"), nao()] });
pontuada({ codigo: "descarte", categoria: "dados", peso: 2, icone: "Trash2",
  texto: "Existe procedimento para descartar documentos e equipamentos com dados?",
  explicacao: "Formatar um disco não apaga os dados de verdade; papéis vão inteiros para o lixo.",
  opcoes: [sim("Sim, com destruição ou apagamento seguro"), parcial("Às vezes"), nao()] });
pontuada({ codigo: "plano_continuidade", categoria: "continuidade", peso: 3.5, contexto: "continuidade", icone: "Route",
  texto: "Existe um plano de continuidade das operações?",
  explicacao: "Define como a empresa continua atendendo se um sistema, a internet ou o escritório ficarem indisponíveis.",
  termo: { nome: "plano de continuidade", ajuda: "Lista do que é essencial, quanto tempo a empresa aguenta sem cada coisa e qual é a alternativa em cada caso." },
  opcoes: [sim("Sim, escrito e testado"), parcial("Existe, mas nunca foi testado", 0.4), nao()] });

// --------------------------------------------------------- Etapa 9 — Histórico
etapa(9);
perfil({ codigo: "incidentes", tipo: "multipla", texto: "A empresa já enfrentou alguma destas situações?", icone: "History",
  explicacao: "Marque todas que se aplicam. Essas respostas não reduzem a nota: servem para priorizar as recomendações.",
  opcoes: [info("perda_arquivos", "Perda de arquivos importantes"), info("virus", "Infecção por vírus"),
    info("ransomware", "Sequestro de dados (ransomware)"), info("email_invadido", "Invasão de contas de e-mail"),
    info("golpe_financeiro", "Golpes financeiros"), info("vazamento", "Vazamento de informações"),
    info("indisponibilidade", "Indisponibilidade de sistemas"), info("ex_colaborador", "Acesso indevido por antigos colaboradores"),
    info("nenhum", "Nenhum incidente conhecido", true), info("prefiro_nao", "Prefiro não informar", true)],
  termo: { nome: "ransomware", ajuda: "Programa que cifra os arquivos da empresa e exige pagamento para devolvê-los. Backups isolados e testados são a principal defesa." } });

// ---------------------------------------------------------- Etapa 10 — Orçamento
etapa(10);
perfil({ codigo: "orcamento", texto: "Qual é o orçamento disponível para melhorar a infraestrutura e a segurança digital da sua empresa?",
  icone: "Wallet", explicacao: "O valor serve para montar cenários. Nada é cobrado nem compartilhado.",
  opcoes: [info("indefinido", "Não possuo orçamento definido"), info("ate500", "Até R$ 500"),
    info("500a1000", "De R$ 500 a R$ 1.000"), info("1000a3000", "De R$ 1.000 a R$ 3.000"),
    info("3000a5000", "De R$ 3.000 a R$ 5.000"), info("5000a10000", "De R$ 5.000 a R$ 10.000"),
    info("10000a20000", "De R$ 10.000 a R$ 20.000"), info("20000a50000", "De R$ 20.000 a R$ 50.000"),
    info("mais50000", "Acima de R$ 50.000"), info("personalizado", "Informar valor personalizado")] });
perfil({ codigo: "orcamento_valor", tipo: "moeda", texto: "Qual valor você quer considerar?", icone: "Banknote",
  explicacao: "Informe o valor total disponível para investimentos iniciais, em reais.",
  condicao: { todas: [{ pergunta: "orcamento", em: ["personalizado"] }] } });
perfil({ codigo: "mensal_disponivel", texto: "Existe disponibilidade para investimento mensal recorrente?", icone: "Repeat",
  explicacao: "Serviços como backup em nuvem e proteção gerenciada costumam ser cobrados por mês.",
  opcoes: [info("nao", "Não"), info("ate300", "Sim, até R$ 300 por mês"), info("300a1000", "Sim, de R$ 300 a R$ 1.000 por mês"),
    info("1000a3000", "Sim, de R$ 1.000 a R$ 3.000 por mês"), info("mais3000", "Sim, acima de R$ 3.000 por mês")], naoSei: true });
perfil({ codigo: "preferencia_investimento", texto: "A empresa prefere realizar investimentos pontuais?", icone: "Coins",
  explicacao: "Ajuda a escolher entre soluções compradas de uma vez e serviços por assinatura.",
  opcoes: [info("pontual", "Sim, prefiro pagar de uma vez"), info("recorrente", "Prefiro custos mensais menores"),
    info("indiferente", "Tanto faz")] });
perfil({ codigo: "gradual", texto: "Existe interesse em implementar melhorias gradualmente?", icone: "TrendingUp",
  explicacao: "Um plano em fases distribui o custo e o esforço ao longo dos meses.",
  opcoes: [info("sim", "Sim"), info("nao", "Não, prefiro resolver o máximo de uma vez")] });
perfil({ codigo: "objetivo", tipo: "multipla", texto: "Qual é o principal objetivo do investimento?", icone: "Target",
  explicacao: "Pode marcar mais de um. Recomendações ligadas ao objetivo sobem na ordem de prioridade dentro do mesmo nível de risco.",
  opcoes: [info("perda_dados", "Evitar perda de dados"), info("seguranca_geral", "Melhorar a segurança geral"),
    info("interrupcoes", "Evitar interrupções nas operações"), info("dados_clientes", "Proteger informações dos clientes"),
    info("modernizar", "Modernizar a infraestrutura"), info("golpes", "Reduzir riscos de golpes e ataques digitais"),
    info("organizar_ti", "Melhorar a organização da TI")] });

export const PERGUNTAS: Pergunta[] = lista;
