// Tipos do catálogo de regras. O mesmo formato vem do banco (versão vigente) e da carga
// inicial em código, para que o motor de avaliação rode igual no servidor e no navegador.

export type Natureza = "pontua" | "nao_sei" | "nao_aplica" | "informativa";
export type TipoPergunta = "unica" | "multipla" | "texto" | "numero" | "moeda";
export type Contexto = "continuidade" | "dados" | "remoto" | "financeiro";
export type Prioridade = "critica" | "alta" | "media" | "baixa";
export type Dificuldade = "baixa" | "media" | "alta";

export interface Opcao {
  codigo: string;
  rotulo: string;
  natureza: Natureza;
  /** Maturidade de 0 a 1; só existe quando natureza = "pontua". */
  valor: number | null;
  exclusiva?: boolean;
}

/** Condição de exibição: a pergunta só aparece se a regra for verdadeira. */
export interface RegraCondicao {
  pergunta: string;
  /** Alguma das opções escolhidas está nesta lista. */
  em?: string[];
  /** Nenhuma das opções escolhidas está nesta lista (sem resposta conta como verdadeiro). */
  naoEm?: string[];
}
export interface Condicao {
  todas?: RegraCondicao[];
  alguma?: RegraCondicao[];
}

export interface Pergunta {
  codigo: string;
  etapa: number;
  categoria: string | null;
  tipo: TipoPergunta;
  texto: string;
  explicacao: string;
  termo?: { nome: string; ajuda: string };
  peso: number;
  contexto?: Contexto;
  condicao?: Condicao;
  obrigatoria: boolean;
  ordem: number;
  icone?: string;
  opcoes: Opcao[];
}

export interface Categoria {
  codigo: string;
  nome: string;
  descricao: string;
  peso: number;
  icone: string;
  ordem: number;
}

export interface Faixa {
  min: number;
  max: number;
}

/** Faixas de custo em reais. Os termos por colaborador e por computador são somados à base. */
export interface ParametrosCusto {
  gratuito?: boolean;
  inicial: { base: Faixa; porColaborador?: Faixa; porComputador?: Faixa };
  mensal?: { base: Faixa; porColaborador?: Faixa; porComputador?: Faixa };
}

/** A recomendação dispara quando alguma das perguntas tem valor menor ou igual ao limite. */
export interface Gatilho {
  perguntas: { codigo: string; ate: number }[];
  /** Dispara também quando houver ao menos N pontos não verificados no diagnóstico. */
  naoVerificadosMin?: number;
}

export interface Recomendacao {
  codigo: string;
  categoria: string;
  titulo: string;
  problema: string;
  risco: string;
  solucao: string;
  porque: string;
  beneficios: string[];
  impacto: string;
  prioridadeBase: Prioridade;
  dificuldade: Dificuldade;
  prazoDias: number;
  requerEspecialista: boolean;
  custo: ParametrosCusto;
  premissas: string;
  dependencias: string[];
  gatilho: Gatilho;
}

export interface Catalogo {
  versao: number;
  categorias: Categoria[];
  perguntas: Pergunta[];
  recomendacoes: Recomendacao[];
}

/** Resposta como fica gravada: códigos de opção, número, valor em centavos ou texto. */
export type ValorResposta = string[] | number | string;
export type Respostas = Record<string, ValorResposta>;

export const ETAPAS: { numero: number; titulo: string; descricao: string; icone: string }[] = [
  { numero: 1, titulo: "Perfil da empresa", descricao: "Contexto do negócio para pesar cada risco corretamente.", icone: "Building2" },
  { numero: 2, titulo: "Servidores e armazenamento", descricao: "Onde ficam os arquivos e sistemas da empresa.", icone: "Server" },
  { numero: 3, titulo: "Segurança de rede", descricao: "Internet, Wi-Fi e acesso remoto.", icone: "Network" },
  { numero: 4, titulo: "Proteção dos computadores", descricao: "Atualizações, antivírus e uso dos equipamentos.", icone: "Laptop" },
  { numero: 5, titulo: "Backup e recuperação", descricao: "A capacidade real de recuperar os dados.", icone: "DatabaseBackup" },
  { numero: 6, titulo: "Senhas e controle de acesso", descricao: "Quem acessa o quê, e como.", icone: "KeyRound" },
  { numero: 7, titulo: "E-mails e prevenção de golpes", descricao: "O canal mais usado em fraudes contra empresas.", icone: "Mail" },
  { numero: 8, titulo: "Gestão e proteção de dados", descricao: "Políticas, responsáveis e boas práticas de privacidade.", icone: "ClipboardCheck" },
  { numero: 9, titulo: "Histórico de incidentes", descricao: "O que já aconteceu ajuda a priorizar o que fazer.", icone: "History" },
  { numero: 10, titulo: "Capacidade de investimento", descricao: "Para montar um plano que caiba no orçamento.", icone: "Wallet" },
];
