// Dados de DEMONSTRAÇÃO, fictícios e marcados (conta.demonstracao e empresa.demonstracao).
import { CATALOGO_INICIAL, type Respostas } from "../src/lib/catalogo";
import type { Executor } from "../src/server/catalogo-carga";
import { concluir } from "../src/server/conclusao";
import { pendencias, validarResposta } from "../src/lib/motor";

/** Falha alto se a demonstração tiver código de opção inexistente ou pergunta obrigatória sem resposta. */
function conferir(nome: string, r: Respostas) {
  const erros: string[] = [];
  for (const [codigo, valor] of Object.entries(r)) {
    const p = CATALOGO_INICIAL.perguntas.find((x) => x.codigo === codigo);
    const v = p ? validarResposta(p, valor) : { ok: false as const, erro: "pergunta inexistente" };
    if (!v.ok) erros.push(`${codigo}=${JSON.stringify(valor)}: ${v.erro}`);
  }
  for (const p of pendencias(CATALOGO_INICIAL, r)) erros.push(`${p.codigo}: obrigatória sem resposta`);
  if (erros.length) throw new Error(`Demonstração "${nome}" inválida:\n${erros.join("\n")}`);
}

const BASE: Respostas = {
  empresa_nome: "Clínica Exemplo (demonstração)", segmento: ["saude"], colaboradores: ["6a20"], computadores: ["6a20"],
  unidades: ["1"], remoto: ["alguns"], ti_interna: ["nao"], ti_terceirizada: ["demanda"], dependencia: ["alta"],
  dados_sensiveis: ["pessoais", "saude"], impacto_parada: ["grande"],
  servidor_proprio: ["fisico"], servicos_nuvem: ["alguns"], arquivos_centralizados: ["parcial"], compartilhamento: ["sim"],
  controle_acesso_arquivos: ["parcial"], atualizacao_servidores: ["parcial"], local_servidor: ["nao"], nobreak: ["nao"],
  responsavel_manutencao: ["parcial"],
  firewall: ["roteador"], wifi_senha: ["forte"], wifi_visitantes: ["mesma"], senha_roteador: ["nao_sei"],
  equipamentos_rede_atualizados: ["nao_sei"], controle_dispositivos: ["nao"], acesso_remoto: ["ferramenta"], monitoramento_rede: ["nao"],
  antivirus: ["todos"], atualizacao_so: ["parcial"], so_sem_suporte: ["alguns"], instalacao_programas: ["livre"],
  permissoes_admin: ["todos"], gestao_central: ["nao"], bloqueio_tela: ["parcial"], criptografia: ["nao"], perda_roubo: ["nao"],
  recuperacao_total: ["parcial"], faz_backup: ["parcial"], frequencia_backup: ["semanal"], backup_automatico: ["manual"],
  local_backup: ["mesmo"], copia_externa: ["nao"], copia_isolada: ["nao"], teste_restauracao: ["nunca"],
  procedimento_recuperacao: ["nao"],
  contas_individuais: ["parcial"], senhas_compartilhadas: ["as_vezes"], mfa_sistemas: ["parcial"], politica_senhas: ["nao"],
  gerenciador_senhas: ["nao"], acesso_por_funcao: ["parcial"], desligamento: ["nem_sempre"], revisao_permissoes: ["nao"],
  contas_admin_separadas: ["nao"],
  email_corporativo: ["dominio"], antispam: ["parcial"], mfa_email: ["parcial"], treinamento_golpes: ["nao"],
  procedimento_suspeitos: ["parcial"], confirmacao_pagamentos: ["parcial"], tentativas_fraude: ["sim"], canal_incidentes: ["parcial"],
  politica_seguranca: ["nao"], responsavel_incidentes: ["parcial"], inventario: ["parcial"], avaliacoes_periodicas: ["nao"],
  treinamento_geral: ["nao"], acesso_dados_pessoais: ["parcial"], mapeamento_dados: ["nao"], encarregado_dados: ["nao"],
  resposta_vazamento: ["nao"], descarte: ["nao"], plano_continuidade: ["nao"],
  incidentes: ["virus", "golpe_financeiro"],
  orcamento: ["5000a10000"], mensal_disponivel: ["300a1000"], preferencia_investimento: ["indiferente"], gradual: ["sim"],
  objetivo: ["perda_dados", "dados_clientes", "golpes"],
};

// Seis meses depois: backup automatizado, 2FA e confirmação de pagamentos implantados.
const DEPOIS: Respostas = {
  ...BASE, faz_backup: ["sim"], frequencia_backup: ["diaria"], backup_automatico: ["automatico"], copia_externa: ["sim"],
  recuperacao_total: ["seguro"], teste_restauracao: ["recente"], mfa_sistemas: ["sim"], mfa_email: ["sim"],
  confirmacao_pagamentos: ["sim"], treinamento_golpes: ["sim"], atualizacao_so: ["sim"],
};

export async function semearDemonstracao(db: Executor, idConta: number): Promise<void> {
  conferir("antes", BASE);
  conferir("depois", DEPOIS);
  const [ja] = await db.consultar("SELECT id_empresa FROM empresa WHERE id_conta = ? AND demonstracao = TRUE", [idConta]);
  if (ja) { console.log("Dados de demonstração já existem."); return; }

  const [versao] = await db.consultar<{ id_versao: number }>("SELECT id_versao FROM versao_regras WHERE status = 'publicada'");
  const pergs = await db.consultar<{ id_pergunta: number; codigo: string }>(
    "SELECT id_pergunta, codigo FROM pergunta WHERE id_versao = ?", [versao.id_versao]);
  const idPerg = new Map(pergs.map((p) => [p.codigo, p.id_pergunta]));

  const emp = await db.executar(
    "INSERT INTO empresa (id_conta, nome, segmento, numero_colaboradores, demonstracao) VALUES (?, ?, ?, ?, TRUE)",
    [idConta, "Clínica Exemplo (demonstração)", "Saúde", 13]);

  let origem: number | null = null;
  const agora = Date.now();
  for (const [respostas, diasAtras] of [[BASE, 180], [DEPOIS, 5]] as const) {
    const inicio = new Date(agora - diasAtras * 86_400_000);
    const d = await db.executar(
      "INSERT INTO diagnostico (id_empresa, id_versao, id_origem, iniciado_em) VALUES (?, ?, ?, ?)",
      [emp.insertId, versao.id_versao, origem, inicio]);
    for (const [codigo, valor] of Object.entries(respostas)) {
      const id = idPerg.get(codigo);
      if (!id) throw new Error(`Pergunta ${codigo} inexistente na versão vigente.`);
      await db.executar("INSERT INTO resposta (id_diagnostico, id_pergunta, valor) VALUES (?, ?, ?)", [d.insertId, id, JSON.stringify(valor)]);
    }
    const r = await concluir(db, d.insertId, versao.id_versao, CATALOGO_INICIAL, respostas, new Date(inicio.getTime() + 3_600_000));
    console.log(`Diagnóstico de demonstração ${d.insertId}: ${r.resultado.pontuacao}/100, ${r.recomendacoes.length} recomendações.`);
    origem = d.insertId;
  }
  // No diagnóstico mais recente, parte do plano já está em execução (dá vida à linha do tempo).
  const itens = await db.consultar<{ id_plano_item: number }>(
    "SELECT id_plano_item FROM plano_item WHERE id_diagnostico = ? AND selecionado = TRUE ORDER BY id_plano_item LIMIT 4", [origem]);
  const estados = ["validada", "implementada", "em_andamento", "planejada"];
  for (const [i, it] of itens.entries()) {
    // O banco só aceita "validada" depois de "implementada" (trigger), então passa pelos dois.
    if (estados[i] === "validada") await db.executar("UPDATE plano_item SET status = 'implementada' WHERE id_plano_item = ?", [it.id_plano_item]);
    await db.executar("UPDATE plano_item SET status = ? WHERE id_plano_item = ?", [estados[i], it.id_plano_item]);
  }
}
