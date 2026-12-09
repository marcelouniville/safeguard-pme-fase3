import type { Respostas } from "../catalogo/tipos";
import type { ResultadoAvaliacao } from "./avaliacao";
import { opcoesEscolhidas } from "./condicoes";
import type { RecomendacaoAplicada } from "./recomendacoes";

// Resumo "O que identificamos na sua empresa", montado por regras a partir das respostas.
// Nada aqui é inventado: cada frase depende de uma resposta ou de um resultado calculado.

const CONSEQUENCIA: Record<string, string> = {
  backup: "uma falha grave ou ataque digital pode comprometer a recuperação de informações essenciais para a continuidade das operações",
  acessos: "uma senha vazada ou um ex-colaborador com acesso ativo pode abrir caminho para sistemas e dados importantes",
  rede: "conexões indevidas à rede da empresa podem passar sem controle",
  dispositivos: "computadores desatualizados ou desprotegidos podem ser a porta de entrada de vírus e sequestro de dados",
  email: "golpes por e-mail e fraudes de pagamento têm mais chance de dar certo",
  continuidade: "um incidente pode deixar a empresa parada por mais tempo do que o necessário",
  dados: "um vazamento de dados pessoais pode afetar clientes e a confiança na empresa",
  gestao: "as boas práticas dependem de pessoas, e não de regras definidas",
  infraestrutura: "os dados e sistemas concentrados nos equipamentos ficam mais expostos a falhas",
};

const lista = (itens: string[]) =>
  itens.length <= 1 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function gerarResumo(resultado: ResultadoAvaliacao, respostas: Respostas, recs: RecomendacaoAplicada[]): string[] {
  const paragrafos: string[] = [];
  const confiaveis = resultado.categorias.filter((c) => c.pontuacao !== null && c.verificavelPct >= 50);
  const fortes = confiaveis.filter((c) => (c.pontuacao as number) >= 75).sort((a, b) => (b.pontuacao as number) - (a.pontuacao as number)).slice(0, 2);
  const fracas = confiaveis.filter((c) => (c.pontuacao as number) < 55).sort((a, b) => (a.pontuacao as number) - (b.pontuacao as number)).slice(0, 2);

  const abertura = `A pontuação de maturidade é ${resultado.pontuacao}/100 (${minuscula(resultado.faixa)}).`;
  if (fortes.length && fracas.length) {
    paragrafos.push(`${abertura} Sua empresa apresenta boas práticas em ${lista(fortes.map((c) => minuscula(c.nome)))}, porém identificamos pontos importantes relacionados a ${lista(fracas.map((c) => minuscula(c.nome)))}.`);
  } else if (fracas.length) {
    paragrafos.push(`${abertura} Os pontos que mais pedem atenção estão em ${lista(fracas.map((c) => minuscula(c.nome)))}.`);
  } else if (fortes.length) {
    paragrafos.push(`${abertura} As respostas mostram boas práticas, com destaque para ${lista(fortes.map((c) => minuscula(c.nome)))}.`);
  } else {
    paragrafos.push(abertura);
  }

  const principal = resultado.fragilidades[0];
  if (principal) {
    const cat = resultado.categorias.find((c) => c.nome === principal.categoria);
    const consequencia = cat ? CONSEQUENCIA[cat.codigo] : undefined;
    const impacto = opcoesEscolhidas(respostas.impacto_parada)[0];
    const dependente = impacto === "para" || impacto === "grande";
    if (consequencia) {
      paragrafos.push(`Atualmente, ${consequencia}${dependente ? ", e a empresa informou que uma parada nos sistemas interromperia grande parte das operações" : ""}.`);
    }
  }

  if (resultado.criticos > 0) {
    paragrafos.push(
      `Foram identificados ${resultado.criticos} ${resultado.criticos === 1 ? "ponto crítico" : "pontos críticos"}${resultado.pontuacao > 60 ? ", que continuam relevantes mesmo com a pontuação geral razoável" : ""}. ` +
        (recs[0] ? `A primeira ação sugerida é: ${minuscula(recs[0].rec.titulo)}.` : ""),
    );
  }

  if (resultado.pontosNaoVerificados > 0) {
    paragrafos.push(
      `${resultado.pontosNaoVerificados} ${resultado.pontosNaoVerificados === 1 ? "ponto foi respondido" : "pontos foram respondidos"} com "Não sei informar". Eles não reduziram a nota, mas a confiança do diagnóstico é ${resultado.confianca === "alta" ? "alta" : resultado.confianca === "media" ? "média" : "baixa"} (${resultado.verificavelPct}% das informações verificáveis). Vale confirmá-los com o responsável de TI.`,
    );
  }
  return paragrafos;
}
