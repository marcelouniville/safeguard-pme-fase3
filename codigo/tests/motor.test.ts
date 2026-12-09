import { describe, expect, it } from "vitest";
import { CATALOGO_INICIAL, validarCatalogo, type Respostas } from "@/lib/catalogo";
import {
  avaliar, diagnosticar, faixaDe, nivelRiscoDe, pendencias, perguntasVisiveis, projetarPontuacao,
  respostasEfetivas, validarResposta,
} from "@/lib/motor";

const C = CATALOGO_INICIAL;

/** Responde todas as perguntas pontuadas com a opção de maior ou menor valor. */
function responderTudo(modo: "melhor" | "pior" | "nao_sei", base: Respostas = {}): Respostas {
  const r: Respostas = {
    empresa_nome: "Empresa Teste", segmento: ["servicos"], colaboradores: ["6a20"], computadores: ["6a20"],
    unidades: ["1"], remoto: ["alguns"], ti_interna: ["nao"], ti_terceirizada: ["demanda"], dependencia: ["alta"],
    dados_sensiveis: ["pessoais"], impacto_parada: ["grande"], servidor_proprio: ["fisico"], servicos_nuvem: ["alguns"],
    compartilhamento: ["sim"], tentativas_fraude: ["nao"], incidentes: ["nenhum"], orcamento: ["3000a5000"],
    mensal_disponivel: ["ate300"], preferencia_investimento: ["indiferente"], gradual: ["sim"], objetivo: ["perda_dados"],
    ...base,
  };
  for (let i = 0; i < 5; i++) {
    for (const p of perguntasVisiveis(C, r)) {
      if (r[p.codigo] !== undefined || !p.categoria) continue;
      const pontua = p.opcoes.filter((o) => o.natureza === "pontua").sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0));
      if (modo === "nao_sei") r[p.codigo] = ["nao_sei"];
      else r[p.codigo] = [(modo === "melhor" ? pontua[0] : pontua[pontua.length - 1]).codigo];
    }
  }
  return r;
}

describe("catálogo", () => {
  it("é consistente (categorias, condições, gatilhos e dependências)", () => {
    expect(validarCatalogo(C)).toEqual([]);
  });
  it("tem 10 etapas e 9 categorias", () => {
    expect(new Set(C.perguntas.map((p) => p.etapa)).size).toBe(10);
    expect(C.categorias).toHaveLength(9);
  });
  it("toda pergunta técnica permite 'Não sei informar'", () => {
    for (const p of C.perguntas.filter((x) => x.categoria)) {
      expect(p.opcoes.some((o) => o.natureza === "nao_sei")).toBe(true);
    }
  });
});

describe("questionário adaptativo", () => {
  it("esconde perguntas de servidor quando a empresa não tem servidor físico", () => {
    const visiveis = perguntasVisiveis(C, { servidor_proprio: ["nao"] }).map((p) => p.codigo);
    expect(visiveis).not.toContain("atualizacao_servidores");
    expect(visiveis).not.toContain("local_servidor");
    expect(perguntasVisiveis(C, { servidor_proprio: ["fisico"] }).map((p) => p.codigo)).toContain("local_servidor");
  });
  it("esconde as perguntas de detalhe do backup quando não há backup", () => {
    const visiveis = perguntasVisiveis(C, { faz_backup: ["nao"] }).map((p) => p.codigo);
    expect(visiveis).not.toContain("frequencia_backup");
    expect(visiveis).toContain("recuperacao_total");
  });
  it("mostra acesso remoto só quando há trabalho remoto ou filiais", () => {
    const semRemoto = perguntasVisiveis(C, { remoto: ["nao"], unidades: ["1"] }).map((p) => p.codigo);
    expect(semRemoto).not.toContain("acesso_remoto");
    expect(perguntasVisiveis(C, { remoto: ["nao"], unidades: ["2a3"] }).map((p) => p.codigo)).toContain("acesso_remoto");
  });
  it("descarta respostas de perguntas que ficaram escondidas", () => {
    const r = respostasEfetivas(C, { faz_backup: ["nao"], frequencia_backup: ["diaria"] });
    expect(r.frequencia_backup).toBeUndefined();
  });
  it("lista pendências obrigatórias e zera quando tudo é respondido", () => {
    expect(pendencias(C, {}).length).toBeGreaterThan(10);
    expect(pendencias(C, responderTudo("melhor"))).toEqual([]);
  });
  it("valida respostas: opção inexistente, exclusiva combinada e texto vazio", () => {
    const unica = C.perguntas.find((p) => p.codigo === "firewall")!;
    expect(validarResposta(unica, ["inexistente"]).ok).toBe(false);
    expect(validarResposta(unica, ["dedicado", "nao"]).ok).toBe(false);
    const multipla = C.perguntas.find((p) => p.codigo === "incidentes")!;
    expect(validarResposta(multipla, ["virus", "nenhum"]).ok).toBe(false);
    expect(validarResposta(multipla, ["virus", "ransomware"]).ok).toBe(true);
    const texto = C.perguntas.find((p) => p.codigo === "empresa_nome")!;
    expect(validarResposta(texto, "   ").ok).toBe(false);
  });
});

describe("pontuação", () => {
  it("todas as melhores respostas dão 100 e nenhuma fragilidade", () => {
    const r = avaliar(C, responderTudo("melhor"));
    expect(r.pontuacao).toBe(100);
    expect(r.fragilidades).toHaveLength(0);
    expect(r.faixa).toBe("Nível de proteção avançado");
    expect(r.confianca).toBe("alta");
  });
  it("todas as piores respostas dão 0, risco crítico e vários pontos críticos", () => {
    const r = avaliar(C, responderTudo("pior"));
    expect(r.pontuacao).toBe(0);
    expect(r.nivelRisco).toBe("critico");
    expect(r.criticos).toBeGreaterThan(3);
  });
  it("'Não sei informar' não vira zero: reduz a confiança, não a nota", () => {
    const melhor = responderTudo("melhor");
    const comDuvidas: Respostas = { ...melhor, firewall: ["nao_sei"], mfa_email: ["nao_sei"], antivirus: ["nao_sei"] };
    const r = avaliar(C, comDuvidas);
    expect(r.pontuacao).toBe(100);
    expect(r.pontosNaoVerificados).toBe(3);
    expect(r.verificavelPct).toBeLessThan(100);
  });
  it("tudo 'Não sei' resulta em confiança baixa e nenhuma fragilidade inventada", () => {
    const r = avaliar(C, responderTudo("nao_sei"));
    expect(r.confianca).toBe("baixa");
    expect(r.fragilidades).toHaveLength(0);
    expect(r.verificavelPct).toBe(0);
  });
  it("a falta de backup pesa mais em empresa que para sem sistemas", () => {
    const melhor = responderTudo("melhor");
    const depende = avaliar(C, { ...melhor, impacto_parada: ["para"], dependencia: ["total"], faz_backup: ["nao"] });
    const naoDepende = avaliar(C, { ...melhor, impacto_parada: ["baixo"], dependencia: ["baixa"], faz_backup: ["nao"] });
    expect(depende.pontuacao).toBeLessThan(naoDepende.pontuacao);
    const fDep = depende.fragilidades.find((f) => f.pergunta === "faz_backup")!;
    const fNao = naoDepende.fragilidades.find((f) => f.pergunta === "faz_backup")!;
    expect(fDep.gravidade).toBeGreaterThan(fNao.gravidade);
    expect(fDep.severidade).toBe("critica");
  });
  it("não atribui o mesmo peso a todas as perguntas", () => {
    const melhor = responderTudo("melhor");
    const semBloqueio = avaliar(C, { ...melhor, bloqueio_tela: ["nao"] }).pontuacao;
    const semAtualizacao = avaliar(C, { ...melhor, atualizacao_so: ["nao"] }).pontuacao;
    expect(semAtualizacao).toBeLessThan(semBloqueio);
  });
  it("risco crítico eleva o nível de risco mesmo com nota boa", () => {
    expect(nivelRiscoDe(85, 0)).toBe("baixo");
    expect(nivelRiscoDe(85, 1)).toBe("alto");
    expect(nivelRiscoDe(85, 4)).toBe("critico");
  });
  it("faixas seguem 0-20, 21-40, 41-60, 61-80, 81-100", () => {
    expect(faixaDe(20)).toBe("Situação crítica");
    expect(faixaDe(21)).toBe("Nível de proteção baixo");
    expect(faixaDe(60)).toBe("Nível de proteção moderado");
    expect(faixaDe(61)).toBe("Nível de proteção bom");
    expect(faixaDe(81)).toBe("Nível de proteção avançado");
  });
});

describe("recomendações, orçamento e projeção", () => {
  const ruim = responderTudo("pior");
  it("só recomenda o que as respostas justificam", () => {
    const d = diagnosticar(C, responderTudo("melhor"));
    expect(d.recomendacoes).toHaveLength(0);
    const comBackupRuim = diagnosticar(C, { ...responderTudo("melhor"), faz_backup: ["nao"] });
    expect(comBackupRuim.recomendacoes.map((r) => r.rec.codigo)).toEqual(["backup_automatizado"]);
  });
  // Com backup parcial, as perguntas de detalhe do backup aparecem (e são respondidas mal).
  const ruimComBackup = responderTudo("pior", { faz_backup: ["parcial"] });
  it("ordena críticas primeiro e respeita dependências no período", () => {
    const d = diagnosticar(C, ruimComBackup);
    expect(d.recomendacoes[0].prioridade).toBe("critica");
    const ordem = ["imediato", "curto", "medio", "longo"];
    const backup = d.recomendacoes.find((r) => r.rec.codigo === "backup_automatizado")!;
    const isolada = d.recomendacoes.find((r) => r.rec.codigo === "copia_isolada")!;
    expect(ordem.indexOf(isolada.periodo)).toBeGreaterThanOrEqual(ordem.indexOf(backup.periodo));
  });
  it("cenários respeitam o orçamento, exceto o avançado, que avisa", () => {
    const d = diagnosticar(C, { ...ruim, orcamento: ["ate500"], mensal_disponivel: ["ate300"] });
    const [essencial, custoBeneficio, avancado] = d.cenarios;
    expect(essencial.totalInicial.estimado).toBeLessThanOrEqual(500);
    expect(custoBeneficio.totalInicial.estimado).toBeLessThanOrEqual(500);
    expect(avancado.excedeOrcamento).toBe(true);
    expect(avancado.itens.length).toBe(d.recomendacoes.length);
  });
  it("o valor exibido de cada cenário (estimado) cabe no orçamento em qualquer faixa", () => {
    for (const valor of [0, 500, 3000, 10000, 40000]) {
      const d = diagnosticar(C, ruimComBackup, { inicial: valor, mensal: 1000 });
      for (const c of d.cenarios.slice(0, 2)) {
        expect(c.totalInicial.estimado, `${c.tipo} com R$ ${valor}`).toBeLessThanOrEqual(valor);
        expect(c.excedeOrcamento).toBe(false);
      }
    }
  });
  it("prioriza ações gratuitas mesmo sem orçamento", () => {
    const d = diagnosticar(C, { ...ruim, orcamento: ["ate500"] });
    const codigos = d.cenarios[0].itens.map((a) => a.rec.codigo);
    expect(codigos).toContain("mfa");
    expect(codigos).toContain("confirmacao_pagamentos");
  });
  it("nunca esconde risco crítico sem orçamento: ele aparece como remanescente", () => {
    const d = diagnosticar(C, { ...ruim, orcamento: ["ate500"], mensal_disponivel: ["nao"] });
    const essencial = d.cenarios[0];
    const tratadas = new Set(essencial.itens.flatMap((a) => a.perguntas));
    const criticas = d.resultado.fragilidades.filter((f) => f.severidade === "critica");
    for (const f of criticas) {
      expect(tratadas.has(f.pergunta) || essencial.riscosRemanescentes.some((x) => x.pergunta === f.pergunta)).toBe(true);
    }
  });
  it("dependências entram junto: cópia isolada traz o backup automatizado", () => {
    const d = diagnosticar(C, ruimComBackup);
    expect(d.recomendacoes.map((r) => r.rec.codigo)).toContain("copia_isolada");
    const avancado = d.cenarios[2].itens.map((a) => a.rec.codigo);
    expect(avancado.indexOf("backup_automatizado")).toBeLessThan(avancado.indexOf("copia_isolada"));
  });
  it("pontuação projetada é maior que a atual e não passa de 100", () => {
    const d = diagnosticar(C, ruim);
    const p = projetarPontuacao(C, respostasEfetivas(C, ruim), d.recomendacoes);
    expect(p.pontuacao).toBeGreaterThan(d.resultado.pontuacao);
    expect(p.pontuacao).toBeLessThanOrEqual(100);
  });
  it("resumo cita as categorias reais, sem inventar", () => {
    const d = diagnosticar(C, { ...responderTudo("melhor"), faz_backup: ["nao"], recuperacao_total: ["nao"], teste_restauracao: ["nunca"] });
    expect(d.resumo.join(" ")).toMatch(/backup/i);
    expect(d.resumo.join(" ")).toMatch(/recuperação de informações essenciais/);
  });
});
