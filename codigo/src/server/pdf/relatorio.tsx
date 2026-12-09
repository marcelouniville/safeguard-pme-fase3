import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { Retrato } from "../conclusao";
import { CONFIANCA, DIFICULDADE, NIVEL_RISCO, PERIODO, PRIORIDADE } from "@/lib/rotulos";
import { faixaReais, reais } from "@/lib/utils";

// Paleta do relatório (mesma das Fases 1 e 2 do projeto).
const AZUL_ESCURO = "#12253b";
const AZUL = "#145e8d";
const VERDE_AGUA = "#0e8f8b";
const CINZA = "#5b6b7c";
const BORDA = "#d9e1ea";
const COR_TOM: Record<string, string> = { perigo: "#c62828", laranja: "#e0621b", alerta: "#b7791f", sucesso: "#2e7d32", primaria: AZUL, neutro: CINZA };
const corFaixa = (v: number | null) => (v === null ? CINZA : v <= 20 ? "#c62828" : v <= 40 ? "#e0621b" : v <= 60 ? "#b7791f" : v <= 80 ? "#2e7d32" : VERDE_AGUA);
const SEV: Record<string, string> = { critica: "Crítico", alta: "Alto", media: "Moderado", baixa: "Baixo" };
const SEV_COR: Record<string, string> = { critica: "#c62828", alta: "#e0621b", media: "#b7791f", baixa: CINZA };

// O @react-pdf 4.9 tem um defeito de paginação raro ("unsupported number") que depende da combinação
// de blocos indivisíveis. Se acontecer, o relatório é gerado de novo sem travar blocos na mesma página.
let semTravas = false;
const trava = () => (semTravas ? {} : { wrap: false as const });

// A fonte padrão (Helvetica) cobre o português, mas não setas e símbolos matemáticos.
const t = (s: string) => s.replace(/→/g, "->").replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/[^\u0000-ɏ–—‘-”•…]/g, "");

const e = StyleSheet.create({
  pagina: { paddingTop: 48, paddingBottom: 56, paddingHorizontal: 44, fontSize: 9.5, color: "#1f2d3d", fontFamily: "Helvetica", lineHeight: 1.45 },
  topo: { position: "absolute", top: 18, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: CINZA },
  rodape: { position: "absolute", bottom: 22, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: CINZA, borderTopWidth: 0.5, borderTopColor: BORDA, paddingTop: 6 },
  capa: { backgroundColor: AZUL_ESCURO, color: "white", marginHorizontal: -44, marginTop: -48, paddingHorizontal: 44, paddingTop: 54, paddingBottom: 28, marginBottom: 20 },
  h1: { fontSize: 20, fontFamily: "Helvetica-Bold", marginBottom: 6, lineHeight: 1.2 },
  h2: { fontSize: 13, lineHeight: 1.3, fontFamily: "Helvetica-Bold", color: AZUL_ESCURO, marginTop: 16, marginBottom: 8, paddingBottom: 3, borderBottomWidth: 1.2, borderBottomColor: VERDE_AGUA },
  h3: { fontSize: 10.5, fontFamily: "Helvetica-Bold", color: AZUL_ESCURO, marginBottom: 3 },
  linha: { flexDirection: "row" },
  cartao: { borderWidth: 0.7, borderColor: BORDA, borderRadius: 4, padding: 9, marginBottom: 7 },
  rotulo: { fontSize: 7.5, color: CINZA, textTransform: "uppercase", letterSpacing: 0.4 },
  numero: { fontSize: 18, fontFamily: "Helvetica-Bold", lineHeight: 1.25, marginVertical: 2 },
  tabela: { borderWidth: 0.7, borderColor: BORDA, borderRadius: 3 },
  th: { flexDirection: "row", backgroundColor: "#eef3f8", fontFamily: "Helvetica-Bold", fontSize: 8, color: AZUL_ESCURO },
  tr: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDA },
  td: { padding: 5 },
  selo: { fontSize: 7.5, fontFamily: "Helvetica-Bold", paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 3, color: "white" },
  muted: { color: CINZA },
  aviso: { backgroundColor: "#fdecea", borderLeftWidth: 3, borderLeftColor: "#c62828", padding: 8, marginVertical: 6 },
});

function Selo({ texto, cor }: { texto: string; cor: string }) {
  return <Text style={[e.selo, { backgroundColor: cor }]}>{t(texto)}</Text>;
}

function Moldura({ empresa, versao }: { empresa: string; versao: string }) {
  return (
    <>
      <View style={e.topo} fixed><Text>SafeGuard PME · {t(empresa)}</Text><Text>Relatório {versao}</Text></View>
      <View style={e.rodape} fixed>
        <Text>Avaliação orientativa, inspirada no NIST CSF e nos CIS Controls. Não é certificação nem auditoria.</Text>
        <Text render={({ pageNumber, totalPages }) => `${pageNumber}/${totalPages}`} />
      </View>
    </>
  );
}

function Capa({ r, empresa, data, versao }: { r: Retrato; empresa: string; data: string; versao: string }) {
  const res = r.resultado;
  const risco = NIVEL_RISCO[res.nivelRisco];
  return (
    <>
      <View style={e.capa}>
        <Text style={{ fontSize: 8.5, color: "#9fc4e0", letterSpacing: 1, marginBottom: 6 }}>RELATÓRIO {versao.toUpperCase()} DE SEGURANÇA</Text>
        <Text style={e.h1}>{t(empresa)}</Text>
        <Text style={{ color: "#c9d8e6" }}>Diagnóstico concluído em {data} · regras v{res.versaoRegras} · gerado em {new Date().toLocaleDateString("pt-BR")}</Text>
      </View>
      <View style={[e.linha, { gap: 8 }]}>
        <View style={[e.cartao, { flex: 1.2, borderLeftWidth: 3, borderLeftColor: corFaixa(res.pontuacao) }]}>
          <Text style={e.rotulo}>Maturidade</Text>
          <Text style={[e.numero, { color: corFaixa(res.pontuacao) }]}>{res.pontuacao}<Text style={{ fontSize: 10, color: CINZA }}> / 100</Text></Text>
          <Text>{t(res.faixa)}</Text>
        </View>
        <View style={[e.cartao, { flex: 1 }]}>
          <Text style={e.rotulo}>Nível de risco</Text>
          <Text style={[e.numero, { fontSize: 13, color: COR_TOM[risco.tom] }]}>{t(risco.rotulo)}</Text>
          <Text style={e.muted}>{res.criticos} ponto(s) crítico(s)</Text>
        </View>
        <View style={[e.cartao, { flex: 1 }]}>
          <Text style={e.rotulo}>Confiança</Text>
          <Text style={[e.numero, { fontSize: 13 }]}>{res.verificavelPct}% verificável</Text>
          <Text style={e.muted}>{t(CONFIANCA[res.confianca].rotulo)} · {res.pontosNaoVerificados} a confirmar</Text>
        </View>
      </View>
    </>
  );
}

function Categorias({ r }: { r: Retrato }) {
  return (
    <View style={e.tabela}>
      <View style={e.th}><Text style={[e.td, { flex: 2.4 }]}>Categoria</Text><Text style={[e.td, { flex: 3 }]}>Pontuação</Text><Text style={[e.td, { width: 70 }]}>Verificável</Text><Text style={[e.td, { width: 60 }]}>Fragilidades</Text></View>
      {r.resultado.categorias.map((c) => (
        <View key={c.codigo} style={e.tr} {...trava()}>
          <Text style={[e.td, { flex: 2.4 }]}>{t(c.nome)}</Text>
          <View style={[e.td, { flex: 3, flexDirection: "row", alignItems: "center", gap: 5 }]}>
            <View style={{ flex: 1, height: 6, backgroundColor: "#eef3f8", borderRadius: 3 }}>
              <View style={{ width: `${c.pontuacao ?? 0}%`, height: 6, backgroundColor: corFaixa(c.pontuacao), borderRadius: 3 }} />
            </View>
            <Text style={{ width: 52, textAlign: "right" }}>{c.pontuacao === null ? "não verif." : `${c.pontuacao}/100`}</Text>
          </View>
          <Text style={[e.td, { width: 70 }]}>{c.verificavelPct}%</Text>
          <Text style={[e.td, { width: 60 }]}>{c.fragilidades}</Text>
        </View>
      ))}
    </View>
  );
}

function Cenarios({ r }: { r: Retrato }) {
  return (
    <View style={[e.linha, { gap: 7 }]}>
      {r.cenarios.map((c) => (
        <View key={c.tipo} style={[e.cartao, { flex: 1 }]} {...trava()}>
          <Text style={e.h3}>{t(c.titulo)}</Text>
          <Text>Inicial: <Text style={{ fontFamily: "Helvetica-Bold" }}>{reais(c.totalInicial.estimado)}</Text></Text>
          <Text style={e.muted}>faixa {t(faixaReais(c.totalInicial))}</Text>
          <Text>Mensal: {c.totalMensal.estimado ? reais(c.totalMensal.estimado) : "sem custo"}</Text>
          <Text>Pontuação projetada: {c.pontuacaoAtual} {"->"} {c.pontuacaoProjetada}</Text>
          <Text style={e.muted}>{c.itens.length} melhorias{c.excedeOrcamento ? " · acima do orçamento" : ""}</Text>
        </View>
      ))}
    </View>
  );
}

function Executivo({ r, empresa, data }: { r: Retrato; empresa: string; data: string }) {
  const criticas = r.resultado.fragilidades.filter((f) => f.severidade === "critica");
  return (
    <Document title={`Relatório executivo - ${empresa}`} author="SafeGuard PME" subject="Diagnóstico de segurança">
      <Page size="A4" style={e.pagina}>
        <Moldura empresa={empresa} versao="executivo" />
        <Capa r={r} empresa={empresa} data={data} versao="executivo" />
        <Text style={e.h2}>O que identificamos na sua empresa</Text>
        {r.resumo.map((p) => <Text key={p} style={{ marginBottom: 5 }}>{t(p)}</Text>)}
        {criticas.length > 0 && (
          <View style={e.aviso} {...trava()}>
            <Text style={[e.h3, { color: "#c62828" }]}>Riscos críticos que exigem ação imediata</Text>
            {criticas.map((f) => <Text key={f.pergunta}>• {t(f.texto)} ({t(f.categoria)}: {t(f.resposta)})</Text>)}
          </View>
        )}
        <Text style={e.h2}>Maturidade por área</Text>
        <Categorias r={r} />
        <Text style={e.h2}>Prioridades recomendadas</Text>
        {r.recomendacoes.slice(0, 8).map((a, i) => (
          <View key={a.rec.codigo} style={e.cartao} {...trava()}>
            <View style={[e.linha, { justifyContent: "space-between", marginBottom: 2 }]}>
              <Text style={[e.h3, { flex: 1 }]}>{i + 1}. {t(a.rec.titulo)}</Text>
              <Selo texto={PRIORIDADE[a.prioridade].rotulo} cor={COR_TOM[PRIORIDADE[a.prioridade].tom]} />
            </View>
            <Text style={e.muted}>{t(a.rec.problema)}</Text>
            <Text style={{ marginTop: 2 }}>Custo: {a.custo.gratuito ? "sem custo" : t(faixaReais(a.custo.inicial))}{a.custo.mensal.max ? ` + ${t(faixaReais(a.custo.mensal))}/mês` : ""} · prazo {t(PERIODO[a.periodo].rotulo.toLowerCase())} ({t(PERIODO[a.periodo].prazo)})</Text>
          </View>
        ))}
        {r.recomendacoes.length > 8 && <Text style={e.muted}>E mais {r.recomendacoes.length - 8} melhorias no relatório técnico.</Text>}
        <Text style={e.h2}>Cenários de investimento</Text>
        <Cenarios r={r} />
        <Text style={[e.muted, { marginTop: 4 }]}>Orçamento informado: {t(r.orcamento.rotulo)} · {t(r.orcamento.rotuloMensal)}. Valores são faixas de referência, sem fornecedor específico.</Text>
      </Page>
    </Document>
  );
}

function Tecnico({ r, empresa, data }: { r: Retrato; empresa: string; data: string }) {
  const res = r.resultado;
  return (
    <Document title={`Relatório técnico - ${empresa}`} author="SafeGuard PME" subject="Diagnóstico de segurança">
      <Page size="A4" style={e.pagina}>
        <Moldura empresa={empresa} versao="técnico" />
        <Capa r={r} empresa={empresa} data={data} versao="técnico" />
        <Text style={e.h2}>Metodologia</Text>
        <Text>Cada resposta recebe um valor de 0 a 1. A pontuação de cada categoria é a média ponderada desses valores, considerando só as respostas verificadas; &quot;Não sei informar&quot; reduz a confiança, não a nota. A nota geral pondera as categorias pelo peso base e pelo contexto da empresa (dependência de sistemas, dados sensíveis, trabalho remoto, operações financeiras). Uma fragilidade é a resposta com valor abaixo de 0,7; sua gravidade é peso efetivo x (1 - valor). Pontos críticos elevam o nível de risco mesmo com nota geral maior.</Text>
        <Text style={[e.muted, { marginTop: 4 }]}>Multiplicadores de contexto: {Object.entries(res.multiplicadores).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(" · ")}</Text>
        <Text style={e.h2}>Maturidade por categoria</Text>
        <Categorias r={r} />
        <Text style={e.h2}>Fragilidades ({res.fragilidades.length})</Text>
        <View style={e.tabela}>
          <View style={e.th}><Text style={[e.td, { flex: 4 }]}>Pergunta</Text><Text style={[e.td, { flex: 1.6 }]}>Categoria</Text><Text style={[e.td, { flex: 1.6 }]}>Resposta</Text><Text style={[e.td, { width: 46 }]}>Gravid.</Text><Text style={[e.td, { width: 56 }]}>Severid.</Text></View>
          {res.fragilidades.map((f) => (
            <View key={f.pergunta} style={e.tr} {...trava()}>
              <Text style={[e.td, { flex: 4 }]}>{t(f.texto)}</Text><Text style={[e.td, { flex: 1.6 }]}>{t(f.categoria)}</Text>
              <Text style={[e.td, { flex: 1.6 }]}>{t(f.resposta)}</Text><Text style={[e.td, { width: 46 }]}>{f.gravidade.toFixed(2)}</Text>
              <Text style={[e.td, { width: 56, color: SEV_COR[f.severidade], fontFamily: "Helvetica-Bold" }]}>{SEV[f.severidade]}</Text>
            </View>
          ))}
        </View>
        {res.naoVerificados.length > 0 && (
          <>
            <Text style={e.h2}>Pontos a confirmar com o responsável de TI ({res.naoVerificados.length})</Text>
            {res.naoVerificados.map((n) => <Text key={n.pergunta}>• {t(n.texto)} <Text style={e.muted}>({t(n.categoria)})</Text></Text>)}
          </>
        )}
        <Text style={e.h2}>Recomendações detalhadas ({r.recomendacoes.length})</Text>
        {r.recomendacoes.map((a, i) => (
          <View key={a.rec.codigo} style={e.cartao} {...trava()}>
            <View style={[e.linha, { justifyContent: "space-between", marginBottom: 3 }]}>
              <Text style={[e.h3, { flex: 1 }]}>{i + 1}. {t(a.rec.titulo)}</Text>
              <Selo texto={`Prioridade ${PRIORIDADE[a.prioridade].rotulo.toLowerCase()}`} cor={COR_TOM[PRIORIDADE[a.prioridade].tom]} />
            </View>
            <Text><Text style={{ fontFamily: "Helvetica-Bold" }}>Problema: </Text>{t(a.rec.problema)}</Text>
            <Text><Text style={{ fontFamily: "Helvetica-Bold" }}>Risco: </Text>{t(a.rec.risco)}</Text>
            <Text><Text style={{ fontFamily: "Helvetica-Bold" }}>Solução: </Text>{t(a.rec.solucao)}</Text>
            <Text><Text style={{ fontFamily: "Helvetica-Bold" }}>Por quê: </Text>{t(a.rec.porque)}</Text>
            <Text style={{ marginTop: 3 }}>
              Dificuldade {t(DIFICULDADE[a.rec.dificuldade].toLowerCase())} · {a.rec.prazoDias} dias ({t(PERIODO[a.periodo].rotulo.toLowerCase())}) · especialista {a.rec.requerEspecialista ? "recomendado" : "não necessário"} · inicial {a.custo.gratuito ? "sem custo" : t(faixaReais(a.custo.inicial))}{a.custo.mensal.max ? ` · mensal ${t(faixaReais(a.custo.mensal))}` : ""}
            </Text>
            <Text style={e.muted}>Premissas: {t(a.rec.premissas)}</Text>
            {a.rec.dependencias.some((d) => r.recomendacoes.some((x) => x.rec.codigo === d)) && <Text style={e.muted}>Depende de: {a.rec.dependencias.flatMap((d) => r.recomendacoes.filter((x) => x.rec.codigo === d).map((x) => t(x.rec.titulo))).join(", ")}</Text>}
          </View>
        ))}
        <Text style={e.h2}>Cenários de investimento</Text>
        <Cenarios r={r} />
      </Page>
    </Document>
  );
}

export async function gerarPdf(versao: "executiva" | "tecnica", r: Retrato, empresa: string, data: string): Promise<Buffer> {
  const doc = () => (versao === "executiva" ? <Executivo r={r} empresa={empresa} data={data} /> : <Tecnico r={r} empresa={empresa} data={data} />);
  try {
    semTravas = false;
    return await renderToBuffer(doc());
  } catch (e) {
    if (!(e instanceof Error) || !e.message.includes("unsupported number")) throw e;
    semTravas = true;
    try { return await renderToBuffer(doc()); } finally { semTravas = false; }
  }
}
