import "server-only";
import { Secret, TOTP } from "otpauth";
import QRCode from "qrcode";

const EMISSOR = "SafeGuard PME";

function totp(segredoBase32: string, rotulo = "conta"): TOTP {
  return new TOTP({ issuer: EMISSOR, label: rotulo, algorithm: "SHA1", digits: 6, period: 30, secret: Secret.fromBase32(segredoBase32) });
}

export function novoSegredo(): string {
  return new Secret({ size: 20 }).base32;
}

export async function qrCodeDataUrl(segredo: string, email: string): Promise<string> {
  return QRCode.toDataURL(totp(segredo, email).toString(), { margin: 1, width: 220 });
}

/** Aceita uma janela de ±1 período (30 s) para diferença de relógio. */
export function conferirCodigo(segredo: string, codigo: string): boolean {
  const limpo = codigo.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(limpo)) return false;
  return totp(segredo).validate({ token: limpo, window: 1 }) !== null;
}
