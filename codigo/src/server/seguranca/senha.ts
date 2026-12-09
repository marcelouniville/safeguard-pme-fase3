import "server-only";
import { hash, verify } from "@node-rs/argon2";

// Argon2id com parâmetros recomendados pela OWASP (19 MiB, 2 iterações).
const OPCOES = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

// Hash fixo para gastar o mesmo tempo quando o e-mail não existe (evita enumeração de contas).
let hashFalso: Promise<string> | null = null;

export function gerarHashSenha(senha: string): Promise<string> {
  return hash(senha, OPCOES);
}

export async function conferirSenha(hashSalvo: string | null, senha: string): Promise<boolean> {
  if (!hashSalvo) {
    hashFalso ??= hash("senha-inexistente-para-tempo-constante", OPCOES);
    await verify(await hashFalso, senha).catch(() => false);
    return false;
  }
  return verify(hashSalvo, senha).catch(() => false);
}

/** Política: 10+ caracteres, sem ser só repetição, sem conter o e-mail. */
export function problemaNaSenha(senha: string, email?: string): string | null {
  if (senha.length < 10) return "A senha precisa ter pelo menos 10 caracteres.";
  if (senha.length > 128) return "A senha pode ter no máximo 128 caracteres.";
  if (/^(.)\1+$/.test(senha)) return "A senha não pode ser um único caractere repetido.";
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(senha)).length;
  if (classes < 2 && senha.length < 16) return "Use letras e números (ou uma frase com 16+ caracteres).";
  if (email) {
    const usuario = email.split("@")[0]?.toLowerCase();
    if (usuario && usuario.length >= 4 && senha.toLowerCase().includes(usuario)) return "A senha não pode conter seu e-mail.";
  }
  const comuns = ["1234567890", "senha12345", "password123", "qwertyuiop", "abc1234567"];
  if (comuns.some((c) => senha.toLowerCase().includes(c))) return "Essa senha é muito comum.";
  return null;
}
