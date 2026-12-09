"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Aviso, Botao, Campo, classeEntrada } from "@/components/ui";
import { api } from "@/lib/utils";

/** Aceita só destinos internos do painel, para não virar redirecionamento aberto. */
function destinoSeguro(volta: string | null | undefined, padrao: string) {
  return volta && /^\/(painel|admin)(\/[\w\-/]*)?$/.test(volta) ? volta : padrao;
}

export function FormEntrar({ volta }: { volta?: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [carregando, setCarregando] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setCarregando(true);
    setErro(undefined);
    const r = await api<{ proximo: string }>("/api/auth/entrar", "POST", { email: f.get("email"), senha: f.get("senha") });
    setCarregando(false);
    if (!r.ok) return setErro(r.erro);
    router.replace(r.dados.proximo === "/painel" ? destinoSeguro(volta, "/painel") : r.dados.proximo);
    router.refresh();
  }
  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
      <Campo rotulo="E-mail" id="email"><input id="email" name="email" type="email" autoComplete="email" required className={classeEntrada} /></Campo>
      <Campo rotulo="Senha" id="senha"><input id="senha" name="senha" type="password" autoComplete="current-password" required className={classeEntrada} /></Campo>
      <Botao type="submit" carregando={carregando} className="w-full">Entrar</Botao>
    </form>
  );
}

export function FormVerificacao() {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [carregando, setCarregando] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCarregando(true);
    setErro(undefined);
    const r = await api<{ proximo: string }>("/api/auth/verificacao", "POST", { codigo: new FormData(e.currentTarget).get("codigo") });
    setCarregando(false);
    if (!r.ok) return setErro(r.status === 401 && /Sessão/.test(r.erro ?? "") ? "Sua sessão expirou. Entre novamente." : r.erro);
    router.replace(r.dados.proximo);
    router.refresh();
  }
  return (
    <form onSubmit={enviar} className="space-y-4">
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
      <Campo rotulo="Código de 6 números" id="codigo" ajuda="Abra o aplicativo autenticador no celular.">
        <input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus
          className={`${classeEntrada} text-center text-lg tracking-[0.5em]`} />
      </Campo>
      <Botao type="submit" carregando={carregando} className="w-full">Confirmar</Botao>
    </form>
  );
}

export function FormCadastro() {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [carregando, setCarregando] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setCarregando(true);
    setErro(undefined);
    setCampos({});
    const r = await api<{ proximo: string }>("/api/auth/cadastro", "POST", {
      nome: f.get("nome"), email: f.get("email"), senha: f.get("senha"), aceite: f.get("aceite") === "on",
    });
    setCarregando(false);
    if (!r.ok) {
      setCampos(r.campos ?? {});
      return setErro(r.erro);
    }
    router.replace("/painel");
    router.refresh();
  }
  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
      <Campo rotulo="Seu nome" id="nome" erro={campos.nome}><input id="nome" name="nome" autoComplete="name" required aria-invalid={Boolean(campos.nome)} className={classeEntrada} /></Campo>
      <Campo rotulo="E-mail" id="email" erro={campos.email}><input id="email" name="email" type="email" autoComplete="email" required aria-invalid={Boolean(campos.email)} className={classeEntrada} /></Campo>
      <Campo rotulo="Senha" id="senha" erro={campos.senha} ajuda="Pelo menos 10 caracteres, com letras e números (ou uma frase longa).">
        <input id="senha" name="senha" type="password" autoComplete="new-password" minLength={10} required aria-invalid={Boolean(campos.senha)} className={classeEntrada} />
      </Campo>
      <label className="flex items-start gap-2.5 text-sm text-texto-2">
        <input type="checkbox" name="aceite" className="mt-0.5 size-4 accent-[var(--primaria)]" />
        <span>Li e aceito a <Link href="/privacidade" className="text-primaria hover:underline" target="_blank">política de privacidade</Link>.</span>
      </label>
      {campos.aceite && <p className="text-xs text-perigo">{campos.aceite}</p>}
      <Botao type="submit" carregando={carregando} className="w-full">Criar conta</Botao>
    </form>
  );
}
