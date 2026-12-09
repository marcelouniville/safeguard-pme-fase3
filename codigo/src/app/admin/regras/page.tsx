import { EditorRegras, NovoRascunho } from "@/components/admin/editor-regras";
import { CabecalhoPagina, Cartao, Selo, TituloCartao } from "@/components/ui";
import { dataHoraBr } from "@/lib/utils";
import { catalogoDaVersao } from "@/server/catalogo";
import { consultar } from "@/server/db";

export const metadata = { title: "Regras e pesos" };
const STATUS = { publicada: { r: "Vigente", t: "sucesso" }, rascunho: { r: "Rascunho", t: "alerta" }, arquivada: { r: "Arquivada", t: "neutro" } } as const;

export default async function AdminRegras() {
  const versoes = await consultar<{ id_versao: number; numero: number; descricao: string; status: keyof typeof STATUS; criada_em: Date; publicada_em: Date | null; perguntas: number; recomendacoes: number; diagnosticos: number }>(
    `SELECT v.id_versao, v.numero, v.descricao, v.status, v.criada_em, v.publicada_em,
            (SELECT COUNT(*) FROM pergunta p WHERE p.id_versao = v.id_versao) AS perguntas,
            (SELECT COUNT(*) FROM recomendacao r WHERE r.id_versao = v.id_versao) AS recomendacoes,
            (SELECT COUNT(*) FROM diagnostico d WHERE d.id_versao = v.id_versao) AS diagnosticos
       FROM versao_regras v ORDER BY v.numero DESC`);
  const rascunho = versoes.find((v) => v.status === "rascunho");
  const cat = rascunho ? await catalogoDaVersao(rascunho.id_versao) : null;
  return (
    <>
      <CabecalhoPagina titulo="Regras e pesos" descricao="As regras são versionadas: uma versão publicada nunca muda, para que resultados antigos continuem reproduzíveis. Ajustes são feitos num rascunho e valem depois de publicados." acoes={!rascunho && <NovoRascunho />} />
      <Cartao className="mb-4 overflow-x-auto">
        <TituloCartao titulo="Versões" />
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs text-texto-3"><tr className="border-b border-borda"><th className="p-3 font-medium">Versão</th><th className="p-3 font-medium">Descrição</th><th className="p-3 font-medium">Conteúdo</th><th className="p-3 font-medium">Diagnósticos</th><th className="p-3 font-medium">Publicada</th></tr></thead>
          <tbody>
            {versoes.map((v) => (
              <tr key={v.id_versao} className="border-b border-borda last:border-0">
                <td className="p-3 whitespace-nowrap">v{v.numero} <Selo tom={STATUS[v.status].t} className="ml-1">{STATUS[v.status].r}</Selo></td>
                <td className="min-w-[260px] p-3 text-texto-2">{v.descricao}</td>
                <td className="p-3 text-xs text-texto-2 whitespace-nowrap">{v.perguntas} perguntas · {v.recomendacoes} recomendações</td>
                <td className="p-3 tabular-nums">{v.diagnosticos}</td>
                <td className="p-3 text-xs text-texto-2 whitespace-nowrap">{v.publicada_em ? dataHoraBr(v.publicada_em) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>
      {rascunho && cat && (
        <EditorRegras key={rascunho.id_versao + String(rascunho.descricao)} id={rascunho.id_versao} numero={rascunho.numero} descricao={rascunho.descricao}
          categorias={cat.categorias.map((c) => ({ codigo: c.codigo, nome: c.nome, peso: c.peso }))}
          perguntas={cat.perguntas.map((p) => ({ codigo: p.codigo, texto: p.texto, categoria: p.categoria, peso: p.peso }))}
          recomendacoes={cat.recomendacoes.map((r) => ({ codigo: r.codigo, titulo: r.titulo, prioridadeBase: r.prioridadeBase, inicialMin: r.custo.inicial.base.min, inicialMax: r.custo.inicial.base.max, gratuito: Boolean(r.custo.gratuito) }))} />
      )}
    </>
  );
}
