import { ok, rota } from "@/server/http";
import { encerrarSessao } from "@/server/sessao";

export const POST = rota({ auth: "nenhuma" }, async () => {
  await encerrarSessao();
  return ok({ proximo: "/" });
});
