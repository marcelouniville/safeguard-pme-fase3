import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().max(254, "E-mail longo demais.").pipe(z.email("Informe um e-mail válido."));
export const senhaSchema = z.string().min(1, "Informe a senha.").max(128, "Senha longa demais.");
export const nomeSchema = z.string().trim().min(2, "Informe o nome.").max(100, "Nome longo demais.")
  .refine((s) => !/[<>]/.test(s), "Use apenas letras, números e pontuação comum.");
export const codigo2faSchema = z.string().trim().regex(/^\d{6}$/, "O código tem 6 números.");
