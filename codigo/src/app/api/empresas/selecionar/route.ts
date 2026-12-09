import { z } from "zod";
import { cookies } from "next/headers";
import { COOKIE_EMPRESA, empresaDaConta } from "@/server/empresas";
import { ok, rota } from "@/server/http";

export const POST = rota({ corpo: z.object({ id: z.number().int().positive() }) }, async ({ usuario, corpo }) => {
  await empresaDaConta(corpo.id, usuario!.id);
  (await cookies()).set(COOKIE_EMPRESA, String(corpo.id), { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" });
  return ok({ id: corpo.id });
});
