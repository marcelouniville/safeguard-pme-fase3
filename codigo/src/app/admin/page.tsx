import { Activity, AlertOctagon, Building2, Globe2, MessageSquare, ShieldCheck, Users } from "lucide-react";
import { CabecalhoPagina, Cartao, Metrica, Selo, TituloCartao } from "@/components/ui";
import { NIVEL_RISCO } from "@/lib/rotulos";
import { metricas } from "@/server/admin";

export const metadata = { title: "Métricas" };

export default async function AdminMetricas() {
  const { n, faixas, porMes } = await metricas();
  const totalFaixas = faixas.reduce((s, f) => s + Number(f.n), 0) || 1;
  const maxMes = Math.max(1, ...porMes.map((m) => Number(m.n)));
  return (
    <>
      <CabecalhoPagina titulo="Administração" descricao="Números agregados da plataforma. Nenhum dado identificável de empresa aparece aqui; para isso, use Empresas com justificativa." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica rotulo="Contas ativas" valor={n.contas} icone={Users} detalhe={`${n.com2fa} com 2FA · ${n.inativas} desativadas ou excluídas`} />
        <Metrica rotulo="Empresas" valor={n.empresas} icone={Building2} detalhe="sem contar a demonstração" />
        <Metrica rotulo="Diagnósticos concluídos" valor={n.concluidos} icone={ShieldCheck} detalhe={`${n.rascunhos} em andamento · média ${n.media || "–"}/100`} />
        <Metrica rotulo="Análises de site" valor={n.analises} icone={Globe2} detalhe={`${n.falhas} falharam`} />
        <Metrica rotulo="Erros (7 dias)" valor={n.erros7d} icone={AlertOctagon} cor={n.erros7d ? "var(--perigo)" : undefined} />
        <Metrica rotulo="Perguntas ao assistente" valor={n.perguntas} icone={MessageSquare} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Cartao className="p-5">
          <TituloCartao icone={Activity} titulo="Diagnósticos por nível de risco" />
          <table className="mt-4 w-full text-sm">
            <tbody>
              {["critico", "alto", "moderado", "baixo"].map((k) => {
                const q = Number(faixas.find((f) => f.nivel === k)?.n ?? 0);
                return (
                  <tr key={k} className="border-t border-borda first:border-0">
                    <td className="py-2"><Selo tom={NIVEL_RISCO[k].tom}>{NIVEL_RISCO[k].rotulo}</Selo></td>
                    <td className="w-1/2 py-2"><div className="h-2 rounded-full bg-cartao-2"><div className="h-2 rounded-full bg-primaria" style={{ width: `${(q / totalFaixas) * 100}%` }} /></div></td>
                    <td className="py-2 text-right tabular-nums">{q}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Cartao>
        <Cartao className="p-5">
          <TituloCartao icone={Activity} titulo="Diagnósticos concluídos por mês" descricao="Últimos 6 meses" />
          {porMes.length === 0 ? <p className="mt-4 text-sm text-texto-3">Nenhum diagnóstico concluído no período.</p> : (
            <table className="mt-4 w-full text-sm"><tbody>
              {porMes.map((m) => (
                <tr key={m.mes} className="border-t border-borda first:border-0">
                  <td className="py-2 tabular-nums">{m.mes.split("-").reverse().join("/")}</td>
                  <td className="w-2/3 py-2"><div className="h-2 rounded-full bg-cartao-2"><div className="h-2 rounded-full bg-primaria" style={{ width: `${(Number(m.n) / maxMes) * 100}%` }} /></div></td>
                  <td className="py-2 text-right tabular-nums">{m.n}</td>
                </tr>
              ))}
            </tbody></table>
          )}
        </Cartao>
      </div>
    </>
  );
}
