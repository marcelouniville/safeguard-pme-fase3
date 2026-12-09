import Link from "next/link";
import {
  Activity, ArrowRight, Bot, CheckCircle2, ClipboardCheck, DatabaseBackup, FileLock2, FileText, Globe2, KeyRound, Laptop, ListChecks,
  Lock, Mail, Network, Server, ShieldCheck, Sparkles, Wallet,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { AlternarTema } from "@/components/tema";
import { BotaoLink, Cartao, Selo } from "@/components/ui";
import { acessoLivre, usuarioAtual } from "@/server/sessao";

const CATEGORIAS = [
  { icone: Server, nome: "Infraestrutura", texto: "Servidores, arquivos e manutenção dos equipamentos." },
  { icone: Network, nome: "Segurança de rede", texto: "Firewall, Wi-Fi, roteadores e acesso remoto." },
  { icone: Laptop, nome: "Dispositivos", texto: "Antivírus, atualizações e permissões dos computadores." },
  { icone: DatabaseBackup, nome: "Backup e recuperação", texto: "Cópias de segurança e capacidade real de recuperar dados." },
  { icone: KeyRound, nome: "Controle de acessos", texto: "Contas individuais, senhas e autenticação em dois fatores." },
  { icone: Mail, nome: "E-mails e golpes", texto: "Proteção do e-mail, fraudes de pagamento e treinamento." },
  { icone: ClipboardCheck, nome: "Gestão de segurança", texto: "Políticas, inventário e avaliações periódicas." },
  { icone: FileLock2, nome: "Proteção de dados", texto: "Boas práticas de privacidade (indicadores preliminares de LGPD)." },
  { icone: Activity, nome: "Continuidade", texto: "Plano para manter a empresa funcionando após um incidente." },
];

const PASSOS = [
  { n: "1", titulo: "Responda em linguagem simples", texto: "Dez etapas curtas sobre a rotina da empresa. Termos técnicos têm explicação e toda pergunta técnica aceita \"Não sei informar\"." },
  { n: "2", titulo: "Veja os riscos priorizados", texto: "Uma pontuação de 0 a 100, a nota de cada área e os pontos críticos, que aparecem mesmo quando a nota geral é boa." },
  { n: "3", titulo: "Receba um plano que cabe no orçamento", texto: "Três cenários de investimento, um simulador e um cronograma de ações com prazos e responsáveis." },
  { n: "4", titulo: "Acompanhe a evolução", texto: "Marque o que foi implementado, refaça o diagnóstico partindo das respostas anteriores e compare os resultados." },
];

const BENEFICIOS = [
  { icone: Sparkles, titulo: "Sem jargão", texto: "Cada risco é explicado pelo impacto no negócio, não pela sigla técnica." },
  { icone: Wallet, titulo: "Investimento consciente", texto: "Ações gratuitas e de baixo custo vêm primeiro quando trazem benefício real." },
  { icone: ListChecks, titulo: "Prioridades claras", texto: "Você sabe o que fazer nesta semana, neste mês e nos próximos meses." },
  { icone: FileText, titulo: "Relatórios para decidir", texto: "Versão executiva para a direção e versão técnica para quem vai implementar." },
];

const FAQ = [
  ["Preciso entender de tecnologia para usar?", "Não. As perguntas são sobre a rotina da empresa, com explicações simples. Quando não souber algo, escolha \"Não sei informar\": a resposta não reduz a nota, apenas indica que o ponto precisa ser confirmado."],
  ["O diagnóstico é uma certificação ou auditoria?", "Não. É uma avaliação orientativa, inspirada em boas práticas reconhecidas (como NIST CSF e CIS Controls), baseada nas respostas fornecidas. Não substitui uma auditoria técnica ou parecer jurídico sobre LGPD."],
  ["Vocês pedem senhas ou dados confidenciais?", "Nunca. O questionário não solicita senhas, endereços IP internos, credenciais nem detalhes confidenciais da infraestrutura."],
  ["A análise de site faz algum ataque?", "Não. São verificações passivas e não intrusivas: certificado, cabeçalhos, cookies, registros de DNS e conteúdo público da página. Não há força bruta, tentativas de login, exploração de falhas nem varredura de portas. Você precisa confirmar que tem autorização para avaliar o domínio."],
  ["Os valores do plano de investimento são orçamentos?", "São estimativas em faixas, com as premissas sempre informadas. Servem para planejar; antes de contratar, peça cotações a fornecedores."],
  ["Posso excluir meus dados?", "Sim. Em Configurações você exclui a conta e todos os diagnósticos, análises, conversas e relatórios associados."],
];

export default async function Inicio() {
  const usuario = await usuarioAtual();
  return (
    <div className="relative overflow-x-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[680px] brilho-primario" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[680px] grade-fundo opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm text-texto-2 md:flex" aria-label="Seções">
          <a href="#como-funciona" className="hover:text-texto">Como funciona</a>
          <a href="#categorias" className="hover:text-texto">O que avaliamos</a>
          <a href="#privacidade" className="hover:text-texto">Privacidade</a>
          <a href="#perguntas" className="hover:text-texto">Dúvidas</a>
        </nav>
        <div className="flex items-center gap-2">
          <AlternarTema />
          {usuario || acessoLivre ? <BotaoLink href="/painel">{usuario ? "Abrir painel" : "Abrir plataforma"}</BotaoLink> : (
            <>
              <BotaoLink href="/entrar" variante="fantasma">Entrar</BotaoLink>
              <BotaoLink href="/cadastro" className="hidden sm:inline-flex">Criar conta</BotaoLink>
            </>
          )}
        </div>
      </header>

      <main className="relative z-10">
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-14 text-center md:pt-24">
          <Selo tom="primaria" className="mb-6">Diagnóstico gratuito para pequenas e médias empresas</Selo>
          <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-6xl">
            Sua empresa está <span className="bg-gradient-to-r from-primaria to-ciano bg-clip-text text-transparent">realmente protegida?</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-texto-2 text-balance md:text-lg">
            Descubra os riscos da sua infraestrutura tecnológica, identifique fragilidades de segurança e receba um plano de melhorias personalizado para proteger sua empresa.
          </p>

          <div className="mx-auto mt-12 grid max-w-4xl gap-5 text-left md:grid-cols-2">
            <Cartao className="group relative overflow-hidden p-7 transition hover:-translate-y-0.5 hover:border-primaria/50">
              <span className="grid size-11 place-items-center rounded-xl bg-primaria-suave text-primaria"><ShieldCheck className="size-5" /></span>
              <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-texto-3">Opção 01</p>
              <h2 className="mt-1 text-lg font-semibold">Diagnóstico de infraestrutura e segurança</h2>
              <p className="mt-2 text-sm text-texto-2">Avalie o nível de proteção da sua empresa através de um questionário inteligente e receba recomendações personalizadas de melhorias, considerando seu orçamento.</p>
              <BotaoLink href="/painel/diagnosticos" className="mt-6">Iniciar diagnóstico <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></BotaoLink>
            </Cartao>
            <Cartao className="group relative overflow-hidden p-7 transition hover:-translate-y-0.5 hover:border-primaria/50">
              <span className="grid size-11 place-items-center rounded-xl bg-sucesso-suave text-sucesso"><Globe2 className="size-5" /></span>
              <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-texto-3">Opção 02</p>
              <h2 className="mt-1 text-lg font-semibold">Análise de segurança de websites</h2>
              <p className="mt-2 text-sm text-texto-2">Informe o endereço do seu website e identifique possíveis fragilidades, configurações inseguras e riscos relacionados à segurança digital.</p>
              <BotaoLink href="/painel/sites" variante="secundaria" className="mt-6">Analisar meu site <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></BotaoLink>
            </Cartao>
          </div>
        </section>

        <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Como a plataforma funciona</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-texto-2">Do questionário ao plano de ação, em uma linguagem que a direção entende e a equipe de TI consegue executar.</p>
          <div className="mt-12 grid gap-5 md:grid-cols-4">
            {PASSOS.map((p) => (
              <div key={p.n} className="relative">
                <span className="grid size-9 place-items-center rounded-full border border-borda-forte bg-cartao text-sm font-semibold text-primaria">{p.n}</span>
                <h3 className="mt-4 font-semibold">{p.titulo}</h3>
                <p className="mt-2 text-sm text-texto-2">{p.texto}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid gap-5 md:grid-cols-4">
            {BENEFICIOS.map((b) => (
              <Cartao key={b.titulo} className="p-6">
                <b.icone className="size-5 text-primaria" />
                <h3 className="mt-4 font-semibold">{b.titulo}</h3>
                <p className="mt-2 text-sm text-texto-2">{b.texto}</p>
              </Cartao>
            ))}
          </div>
        </section>

        <section id="categorias" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Nove áreas de segurança avaliadas</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-texto-2">O peso de cada área muda conforme o contexto: a falta de backup pesa mais em quem para sem os sistemas.</p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIAS.map((c) => (
              <div key={c.nome} className="flex gap-4 rounded-2xl border border-borda bg-cartao/60 p-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primaria-suave text-primaria"><c.icone className="size-5" /></span>
                <div><h3 className="font-semibold">{c.nome}</h3><p className="mt-1 text-sm text-texto-2">{c.texto}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="text-center">
            <Selo tom="alerta">Exemplo ilustrativo, com dados fictícios</Selo>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight">Como é o relatório</h2>
          </div>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            <Cartao className="p-6">
              <p className="text-sm text-texto-2">Pontuação de maturidade</p>
              <div className="mt-3 flex items-end gap-2"><span className="text-5xl font-semibold text-alerta">48</span><span className="pb-2 text-texto-3">/100</span></div>
              <p className="mt-1 text-sm font-medium">Nível de proteção moderado</p>
              <div className="mt-5 space-y-3 text-sm">
                {[["Backup e recuperação", 22, "var(--perigo)"], ["Controle de acessos", 41, "var(--alerta)"], ["Proteção de dispositivos", 74, "var(--primaria)"]].map(([n, v, c]) => (
                  <div key={n as string}>
                    <div className="mb-1 flex justify-between text-texto-2"><span>{n}</span><span>{v}</span></div>
                    <div className="h-1.5 rounded-full bg-fundo-2"><div className="h-full rounded-full" style={{ width: `${v}%`, background: c as string }} /></div>
                  </div>
                ))}
              </div>
            </Cartao>
            <Cartao className="p-6">
              <div className="flex items-center justify-between"><p className="text-sm text-texto-2">Recomendação prioritária</p><Selo tom="perigo">Crítica</Selo></div>
              <h3 className="mt-3 font-semibold">Implementação de backup automatizado</h3>
              <p className="mt-2 text-sm text-texto-2">As respostas indicam que não há uma rotina estruturada de backup. Uma falha ou ataque pode resultar na perda de documentos importantes.</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-texto-3">Prazo</dt><dd>Imediato</dd></div>
                <div><dt className="text-texto-3">Dificuldade</dt><dd>Média</dd></div>
                <div className="col-span-2"><dt className="text-texto-3">Custo estimado</dt><dd>Faixa de referência, com premissas</dd></div>
              </dl>
            </Cartao>
            <Cartao className="p-6">
              <p className="text-sm text-texto-2">Análise de website</p>
              <ul className="mt-4 space-y-3 text-sm">
                {[["Certificado digital válido", "sucesso", "Aprovado"], ["HSTS não configurado", "alerta", "Moderado"], ["DMARC em modo de monitoramento", "neutro", "Baixo"], ["Reputação (integração não configurada)", "neutro", "Não verificado"]].map(([t, tom, r]) => (
                  <li key={t} className="flex items-center justify-between gap-3"><span className="text-texto-2">{t}</span><Selo tom={tom as "sucesso"}>{r}</Selo></li>
                ))}
              </ul>
            </Cartao>
          </div>
        </section>

        <section id="privacidade" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <Cartao className="grid gap-8 p-8 md:grid-cols-[1fr_1.3fr] md:p-10">
            <div>
              <span className="grid size-11 place-items-center rounded-xl bg-sucesso-suave text-sucesso"><Lock className="size-5" /></span>
              <h2 className="mt-5 text-2xl font-semibold tracking-tight">Proteção e privacidade dos seus dados</h2>
              <p className="mt-3 text-texto-2">Uma plataforma de segurança precisa ser segura. Coletamos só o necessário para o diagnóstico.</p>
            </div>
            <ul className="grid gap-4 text-sm sm:grid-cols-2">
              {[
                ["Minimização", "Não pedimos senhas, IPs internos nem credenciais."],
                ["Isolamento", "Os dados de cada conta ficam separados e só o titular tem acesso."],
                ["Senhas protegidas", "Senhas guardadas com hash Argon2id e verificação em duas etapas opcional."],
                ["Acesso administrativo restrito", "Acesso a dados de empresas exige justificativa e fica registrado em auditoria."],
                ["Exclusão a qualquer momento", "Você apaga a conta e todos os dados associados em Configurações."],
                ["Assistente sem invenções", "O assistente responde só com base nos seus resultados e nas regras da plataforma."],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-3"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-sucesso" /><span><span className="font-medium text-texto">{t}.</span> <span className="text-texto-2">{d}</span></span></li>
              ))}
            </ul>
          </Cartao>
        </section>

        <section id="perguntas" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Perguntas frequentes</h2>
          <div className="mt-10 divide-y divide-borda rounded-2xl border border-borda bg-cartao">
            {FAQ.map(([p, r]) => (
              <details key={p} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {p}<span className="text-texto-3 transition group-open:rotate-45 text-xl leading-none">+</span>
                </summary>
                <p className="mt-3 text-sm text-texto-2">{r}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <Cartao className="relative overflow-hidden p-10 text-center">
            <div className="pointer-events-none absolute inset-0 brilho-primario" aria-hidden />
            <Bot className="relative mx-auto size-8 text-primaria" />
            <h2 className="relative mt-4 text-2xl font-semibold tracking-tight">Comece pelo diagnóstico. Leva cerca de 15 minutos.</h2>
            <p className="relative mx-auto mt-2 max-w-xl text-texto-2">O progresso é salvo automaticamente: você pode parar e continuar depois.</p>
            <div className="relative mt-6 flex flex-wrap justify-center gap-3">
              <BotaoLink href="/painel/diagnosticos">Iniciar diagnóstico</BotaoLink>
              <BotaoLink href="/painel/sites" variante="secundaria">Analisar meu site</BotaoLink>
            </div>
          </Cartao>
        </section>
      </main>

      <footer className="border-t border-borda">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-texto-3">
          <Logo />
          <p>Avaliação orientativa, baseada nas respostas informadas. Não é certificação nem auditoria.</p>
          <Link href="/privacidade" className="hover:text-texto">Política de privacidade</Link>
        </div>
      </footer>
    </div>
  );
}
