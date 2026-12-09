import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

function chave(): Buffer {
  const b64 = process.env.APP_ENC_KEY;
  if (!b64) throw new Error("APP_ENC_KEY não configurada (32 bytes em base64). Veja o .env.example.");
  const k = Buffer.from(b64, "base64");
  if (k.length !== 32) throw new Error("APP_ENC_KEY precisa ter exatamente 32 bytes em base64.");
  return k;
}

/** AES-256-GCM: v1.<iv>.<tag>.<cifra>, tudo em base64url. */
export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), dados.toString("base64url")].join(".");
}

export function decifrar(pacote: string): string {
  const [v, iv, tag, dados] = pacote.split(".");
  if (v !== "v1" || !iv || !tag || !dados) throw new Error("Formato de dado cifrado inválido.");
  const d = createDecipheriv("aes-256-gcm", chave(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(dados, "base64url")), d.final()]).toString("utf8");
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const tokenAleatorio = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
