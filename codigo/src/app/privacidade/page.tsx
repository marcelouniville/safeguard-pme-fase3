import { Logo } from "@/components/logo";

export const metadata = { title: "Política de privacidade" };

const SECOES: [string, string][] = [
  ["Quais dados coletamos", "Nome, e-mail e senha (guardada apenas como hash Argon2id) para a conta; nome e segmento das empresas cadastradas; respostas do questionário; endereços de sites que você pede para analisar e o resultado das verificações; mensagens trocadas com o assistente. Não pedimos senhas de sistemas, endereços IP internos, credenciais nem dados confidenciais da infraestrutura."],
  ["Para que usamos", "Exclusivamente para gerar os diagnósticos, recomendações, relatórios e o histórico de evolução da sua empresa. Não vendemos nem compartilhamos os dados com terceiros para publicidade."],
  ["Assistente com inteligência artificial", "Quando a integração com IA estiver ativa, o resumo do seu diagnóstico e da sua pergunta é enviado ao provedor de IA apenas para gerar a resposta. Sem a integração, o assistente responde por regras, sem enviar dados para fora."],
  ["Análise de sites", "As verificações são passivas: leem o que o site entrega publicamente a qualquer visitante (página inicial, cabeçalhos, certificado e registros de DNS). Você declara ter autorização para avaliar o domínio, e essa confirmação fica registrada."],
  ["Acesso administrativo", "Administradores não veem respostas e resultados de empresas por padrão. Quando o acesso é necessário (suporte, por exemplo), exige justificativa e fica registrado em auditoria, que não pode ser alterada."],
  ["Retenção e exclusão", "Diagnósticos ficam guardados enquanto a conta existir, para permitir a comparação ao longo do tempo. Análises de sites são apagadas após o prazo de retenção configurado. Você pode excluir a conta a qualquer momento em Configurações; todos os dados associados são apagados e a conta fica anonimizada."],
  ["Natureza do diagnóstico", "A plataforma oferece uma avaliação orientativa, inspirada em boas práticas como NIST CSF e CIS Controls. Não é certificação, auditoria nem parecer jurídico sobre a LGPD."],
];

export default function Privacidade() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <Logo />
      <h1 className="mt-10 text-3xl font-semibold tracking-tight">Política de privacidade</h1>
      <p className="mt-2 text-texto-2">Trabalho acadêmico. Versão de referência para o protótipo SafeGuard PME.</p>
      <div className="mt-10 space-y-8">
        {SECOES.map(([t, d]) => (<section key={t}><h2 className="text-lg font-semibold">{t}</h2><p className="mt-2 text-texto-2">{d}</p></section>))}
      </div>
    </div>
  );
}
