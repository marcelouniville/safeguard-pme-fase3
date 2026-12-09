"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, Loader2, Send, Sparkles, Trash2, User } from "lucide-react";
import { Aviso, Botao, Cartao } from "@/components/ui";
import { api, cn } from "@/lib/utils";

type Msg = { papel: "usuario" | "assistente"; conteudo: string; fonte?: string | null; aviso?: string };

const SUGESTOES = [
  "Qual melhoria devo implementar primeiro?", "Qual é o principal risco identificado?", "Como posso melhorar minha segurança sem gastar muito?",
  "Quanto preciso investir para melhorar a segurança?", "Quais problemas devo encaminhar ao meu responsável de TI?", "O que é um firewall?",
  "Minha empresa precisa de um servidor?", "Como funciona um backup em nuvem?", "Por que preciso de autenticação em dois fatores?",
];

// Markdown mínimo e seguro: só **negrito** e listas com "- ", sem HTML.
function Texto({ t }: { t: string }) {
  return (
    <div className="space-y-2">
      {t.split(/\n{2,}/).map((bloco, i) => {
        const linhas = bloco.split("\n");
        const negrito = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (p.startsWith("**") && p.endsWith("**") ? <strong key={j}>{p.slice(2, -2)}</strong> : p));
        if (linhas.every((l) => l.startsWith("- "))) return <ul key={i} className="list-disc space-y-1 pl-5">{linhas.map((l, j) => <li key={j}>{negrito(l.slice(2))}</li>)}</ul>;
        return <p key={i}>{linhas.map((l, j) => <span key={j}>{j > 0 && <br />}{l.startsWith("- ") ? <>• {negrito(l.slice(2))}</> : negrito(l)}</span>)}</p>;
      })}
    </div>
  );
}

export function Chat({ iaAtiva, temDiagnostico }: { iaAtiva: boolean; temDiagnostico: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();
  const [texto, setTexto] = useState("");
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void api<{ mensagens: Msg[] }>("/api/assistente").then((r) => { if (r.ok) setMsgs(r.dados.mensagens); else setErro(r.erro); setCarregando(false); });
  }, []);
  useEffect(() => { fim.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, enviando]);

  async function perguntar(p: string) {
    const pergunta = p.trim();
    if (!pergunta || enviando) return;
    setTexto(""); setErro(undefined); setEnviando(true);
    setMsgs((m) => [...m, { papel: "usuario", conteudo: pergunta }]);
    const r = await api<{ texto: string; fonte: string; aviso?: string }>("/api/assistente", "POST", { pergunta });
    setEnviando(false);
    if (!r.ok) { setErro(r.erro); setMsgs((m) => m.slice(0, -1)); setTexto(pergunta); return; }
    setMsgs((m) => [...m, { papel: "assistente", conteudo: r.dados.texto, fonte: r.dados.fonte, aviso: r.dados.aviso }]);
  }
  async function limpar() {
    const r = await api("/api/assistente", "DELETE");
    if (r.ok) setMsgs([]);
  }
  function enviar(e: FormEvent) { e.preventDefault(); void perguntar(texto); }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
      <Cartao className="flex min-h-[45vh] flex-col lg:min-h-[60vh]">
        <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
          {carregando && <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-texto-3" /></div>}
          {!carregando && msgs.length === 0 && (
            <div className="py-10 text-center">
              <Sparkles className="mx-auto size-8 text-primaria" />
              <p className="mt-3 font-medium">Pergunte sobre os riscos e o plano da sua empresa</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-texto-2">As respostas usam o último diagnóstico concluído e as análises de site. Nunca informe senhas ou dados internos.</p>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={cn("flex gap-3", m.papel === "usuario" && "flex-row-reverse")}>
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", m.papel === "usuario" ? "bg-primaria text-white" : "bg-cartao-2 text-primaria")}>
                {m.papel === "usuario" ? <User className="size-4" /> : <Bot className="size-4" />}
              </span>
              <div className={cn("max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed", m.papel === "usuario" ? "bg-primaria-suave" : "bg-fundo-2")}>
                <Texto t={m.conteudo} />
                {m.papel === "assistente" && (
                  <p className="mt-2 text-[11px] text-texto-3">{m.aviso ?? (m.fonte === "ia" ? "Gerado por IA a partir do seu diagnóstico. Confira antes de decidir." : "Resposta por regras da plataforma.")}</p>
                )}
              </div>
            </div>
          ))}
          {enviando && <div className="flex items-center gap-2 text-sm text-texto-3"><Loader2 className="size-4 animate-spin" />Pensando...</div>}
          <div ref={fim} />
        </div>
        {erro && <div className="px-5"><Aviso tom="perigo">{erro}</Aviso></div>}
        <form onSubmit={enviar} className="flex gap-2 border-t border-borda p-4">
          <label htmlFor="pergunta" className="sr-only">Sua pergunta</label>
          <input id="pergunta" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} placeholder="Escreva sua pergunta..."
            className="h-11 flex-1 rounded-xl border border-borda bg-cartao-2 px-4 text-sm focus:border-primaria focus:outline-none" autoComplete="off" />
          <Botao type="submit" carregando={enviando} disabled={!texto.trim()} aria-label="Enviar"><Send className="size-4" /></Botao>
        </form>
      </Cartao>
      <div className="space-y-4">
        <Cartao className="p-4">
          <p className="text-sm font-medium">{iaAtiva ? "IA ativa" : "Modo por regras"}</p>
          <p className="mt-1 text-xs text-texto-2">{iaAtiva ? "As respostas são geradas pela API do Claude, limitadas aos dados do seu diagnóstico." : "Nenhuma chave de IA está configurada no servidor. As respostas vêm de regras sobre o seu diagnóstico e de um glossário; perguntas abertas têm cobertura limitada."}</p>
          {!temDiagnostico && <p className="mt-2 text-xs text-alerta">Sem diagnóstico concluído, as respostas são genéricas.</p>}
        </Cartao>
        <Cartao className="p-4">
          <p className="mb-2 text-sm font-medium">Perguntas frequentes</p>
          <div className="flex flex-col gap-1.5">
            {SUGESTOES.map((s) => <button key={s} onClick={() => perguntar(s)} disabled={enviando} className="rounded-lg px-2.5 py-1.5 text-left text-xs text-texto-2 hover:bg-cartao-2 hover:text-texto disabled:opacity-50">{s}</button>)}
          </div>
        </Cartao>
        {msgs.length > 0 && <Botao variante="fantasma" className="w-full" onClick={limpar}><Trash2 className="size-4" />Apagar conversa</Botao>}
      </div>
    </div>
  );
}
