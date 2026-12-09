import type { Categoria } from "./tipos";

// Pesos da nota geral. Backup, acessos e continuidade pesam mais porque concentram os
// incidentes que mais param empresas pequenas (perda de dados, sequestro e invasão de conta).
export const CATEGORIAS: Categoria[] = [
  { codigo: "infraestrutura", nome: "Infraestrutura", icone: "Server", peso: 1.0, ordem: 1,
    descricao: "Servidores, armazenamento de arquivos e manutenção dos equipamentos." },
  { codigo: "rede", nome: "Segurança de rede", icone: "Network", peso: 1.1, ordem: 2,
    descricao: "Firewall, Wi-Fi, equipamentos de rede e acesso remoto." },
  { codigo: "dispositivos", nome: "Proteção de dispositivos", icone: "Laptop", peso: 1.1, ordem: 3,
    descricao: "Antivírus, atualizações, permissões e criptografia dos computadores." },
  { codigo: "backup", nome: "Backup e recuperação", icone: "DatabaseBackup", peso: 1.4, ordem: 4,
    descricao: "Cópias de segurança e a capacidade real de recuperar os dados." },
  { codigo: "acessos", nome: "Controle de acessos", icone: "KeyRound", peso: 1.3, ordem: 5,
    descricao: "Contas individuais, senhas, dois fatores e permissões." },
  { codigo: "email", nome: "Segurança de e-mails", icone: "Mail", peso: 1.1, ordem: 6,
    descricao: "Proteção do e-mail e prevenção de golpes e fraudes." },
  { codigo: "gestao", nome: "Gestão de segurança", icone: "ClipboardCheck", peso: 0.9, ordem: 7,
    descricao: "Políticas, inventário, treinamento e avaliações periódicas." },
  { codigo: "dados", nome: "Proteção de dados", icone: "FileLock2", peso: 1.1, ordem: 8,
    descricao: "Boas práticas de privacidade e LGPD (indicadores preliminares, não conformidade)." },
  { codigo: "continuidade", nome: "Continuidade operacional", icone: "Activity", peso: 1.2, ordem: 9,
    descricao: "Plano de continuidade, resposta a incidentes e energia." },
];
