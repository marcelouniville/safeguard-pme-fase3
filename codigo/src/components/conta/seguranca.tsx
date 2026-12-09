"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Download, KeyRound, LogOut, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { Aviso, Botao, Campo, Cartao, Selo, TituloCartao, classeEntrada } from "@/components/ui";
import { api } from "@/lib/utils";

type Msg = { tom: "sucesso" | "perigo"; texto: string } | undefined;

function useEnvio() {
  const [msg, setMsg] = useState<Msg>();
  const [carregando, setCarregando] = useState(false);
  async function enviar<T>(url: string, metodo: string, corpo?: unknown, sucesso?: string) {
    setCarregando(true);
    const r = await api<T>(url, metodo, corpo);
    setCarregando(false);
    setMsg(r.ok ? (sucesso ? { tom: "sucesso", texto: sucesso } : undefined) : { tom: "perigo", texto: r.erro ?? "Erro." });
    return r;
  }
  return { msg, setMsg, carregando, enviar };
}

export function TrocarSenha({ demonstracao }: { demonstracao: boolean }) {
  const { msg, carregando, enviar } = useEnvio();
  async function submeter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const r = await enviar("/api/conta/senha", "PUT", { atual: f.get("atual"), nova: f.get("nova") }, "Senha alterada. As outras sessões foram encerradas.");
    if (r.ok) form.reset();
  }
  return (
    <Cartao>
      <TituloCartao icone={KeyRound} titulo="Senha" descricao="Mínimo de 10 caracteres. Senhas muito comuns ou vazadas são recusadas." />
      <form onSubmit={submeter} className="grid gap-4 p-5 sm:grid-cols-2">
        {msg && <div className="sm:col-span-2"><Aviso tom={msg.tom}>{msg.texto}</Aviso></div>}
        {demonstracao && <div className="sm:col-span-2"><Aviso tom="alerta">A senha da conta de demonstração não pode ser alterada.</Aviso></div>}
        <Campo rotulo="Senha atual" id="atual"><input id="atual" name="atual" type="password" required autoComplete="current-password" className={classeEntrada} disabled={demonstracao} /></Campo>
        <Campo rotulo="Nova senha" id="nova"><input id="nova" name="nova" type="password" required minLength={10} autoComplete="new-password" className={classeEntrada} disabled={demonstracao} /></Campo>
        <div><Botao type="submit" carregando={carregando} disabled={demonstracao}>Alterar senha</Botao></div>
      </form>
    </Cartao>
  );
}

export function DoisFatores({ ativo: ativoInicial }: { ativo: boolean }) {
  const router = useRouter();
  const { msg, setMsg, carregando, enviar } = useEnvio();
  const [ativo, setAtivo] = useState(ativoInicial);
  const [config, setConfig] = useState<{ qrCode: string; chaveManual: string } | null>(null);
  const [desativando, setDesativando] = useState(false);

  async function iniciar() {
    const r = await enviar<{ qrCode: string; chaveManual: string }>("/api/conta/2fa", "POST");
    if (r.ok) setConfig(r.dados);
  }
  async function ativar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await enviar("/api/conta/2fa/ativar", "POST", { codigo: f.get("codigo") }, "Verificação em duas etapas ativada.");
    if (r.ok) { setAtivo(true); setConfig(null); router.refresh(); }
  }
  async function desativar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await enviar("/api/conta/2fa", "DELETE", { senha: f.get("senha"), codigo: f.get("codigo") }, "Verificação em duas etapas desativada.");
    if (r.ok) { setAtivo(false); setDesativando(false); router.refresh(); }
  }
  return (
    <Cartao>
      <TituloCartao icone={Smartphone} titulo="Verificação em duas etapas" descricao="Pede um código do aplicativo autenticador (Google Authenticator, Microsoft Authenticator, Authy) a cada login."
        acao={<Selo tom={ativo ? "sucesso" : "neutro"}>{ativo ? "Ativa" : "Desativada"}</Selo>} />
      <div className="space-y-4 p-5">
        {msg && <Aviso tom={msg.tom}>{msg.texto}</Aviso>}
        {!ativo && !config && <Botao onClick={iniciar} carregando={carregando}><ShieldCheck className="size-4" />Ativar</Botao>}
        {!ativo && config && (
          <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={config.qrCode} alt="QR code para o aplicativo autenticador" className="size-44 rounded-xl bg-white p-2" />
            <form onSubmit={ativar} className="space-y-3">
              <p className="text-sm text-texto-2">1. Leia o QR code no aplicativo. Sem câmera? Digite a chave:</p>
              <code className="block break-all rounded-lg bg-fundo-2 px-3 py-2 font-mono text-xs">{config.chaveManual}</code>
              <Campo rotulo="2. Código de 6 dígitos" id="codigo-ativar"><input id="codigo-ativar" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className={`${classeEntrada} max-w-40 tracking-[0.3em]`} /></Campo>
              <div className="flex gap-2"><Botao type="submit" carregando={carregando}>Confirmar</Botao><Botao type="button" variante="fantasma" onClick={() => { setConfig(null); setMsg(undefined); }}>Cancelar</Botao></div>
            </form>
          </div>
        )}
        {ativo && !desativando && <Botao variante="secundaria" onClick={() => setDesativando(true)}>Desativar</Botao>}
        {ativo && desativando && (
          <form onSubmit={desativar} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Campo rotulo="Senha" id="senha-2fa"><input id="senha-2fa" name="senha" type="password" required autoComplete="current-password" className={classeEntrada} /></Campo>
            <Campo rotulo="Código atual" id="codigo-2fa"><input id="codigo-2fa" name="codigo" inputMode="numeric" pattern="\d{6}" maxLength={6} required className={classeEntrada} /></Campo>
            <Botao type="submit" variante="perigo" carregando={carregando}>Confirmar</Botao>
          </form>
        )}
      </div>
    </Cartao>
  );
}

export function PrivacidadeConta({ podeExcluir }: { podeExcluir: boolean }) {
  const router = useRouter();
  const sessoes = useEnvio();
  const exclusao = useEnvio();
  async function excluir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await exclusao.enviar<{ proximo: string }>("/api/conta/excluir", "POST", { senha: f.get("senha"), confirmacao: f.get("confirmacao") });
    if (r.ok) { router.push(r.dados.proximo); router.refresh(); }
  }
  return (
    <Cartao>
      <TituloCartao icone={ShieldCheck} titulo="Privacidade e sessões" />
      <div className="divide-y divide-borda">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div><p className="text-sm font-medium">Encerrar outras sessões</p><p className="text-sm text-texto-2">Sai de todos os outros navegadores e dispositivos.</p>
            {sessoes.msg && <div className="mt-2"><Aviso tom={sessoes.msg.tom}>{sessoes.msg.texto}</Aviso></div>}</div>
          <Botao variante="secundaria" carregando={sessoes.carregando} onClick={() => sessoes.enviar("/api/conta/sessoes", "DELETE", undefined, "Outras sessões encerradas.")}><LogOut className="size-4" />Encerrar</Botao>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div><p className="text-sm font-medium">Baixar meus dados</p><p className="text-sm text-texto-2">Empresas, respostas, resultados, plano e análises de sites, em JSON.</p></div>
          <a href="/api/conta/exportar" className="inline-flex h-10 items-center gap-2 rounded-xl border border-borda px-4 text-sm hover:bg-cartao-2"><Download className="size-4" />Baixar</a>
        </div>
        <div className="p-5">
          <p className="text-sm font-medium text-perigo">Excluir conta</p>
          <p className="text-sm text-texto-2">Apaga a conta, as empresas, os diagnósticos e as análises. O registro de auditoria guarda só que a exclusão ocorreu. Não pode ser desfeito.</p>
          {!podeExcluir ? <p className="mt-2 text-sm text-texto-3">Esta conta (demonstração ou administração) não pode ser excluída por aqui.</p> : (
            <form onSubmit={excluir} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              {exclusao.msg && <div className="sm:col-span-3"><Aviso tom={exclusao.msg.tom}>{exclusao.msg.texto}</Aviso></div>}
              <Campo rotulo="Senha" id="senha-excluir"><input id="senha-excluir" name="senha" type="password" required autoComplete="current-password" className={classeEntrada} /></Campo>
              <Campo rotulo='Digite "EXCLUIR"' id="confirmacao"><input id="confirmacao" name="confirmacao" required className={classeEntrada} autoComplete="off" /></Campo>
              <Botao type="submit" variante="perigo" carregando={exclusao.carregando}><Trash2 className="size-4" />Excluir</Botao>
            </form>
          )}
        </div>
      </div>
    </Cartao>
  );
}
