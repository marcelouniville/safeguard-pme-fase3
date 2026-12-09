"use client";
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { corPontuacao } from "@/lib/rotulos";

const eixo = { fill: "var(--texto-3)", fontSize: 12 };
const estiloDica = {
  contentStyle: { background: "var(--cartao)", border: "1px solid var(--borda)", borderRadius: 12, color: "var(--texto)", fontSize: 13 },
  labelStyle: { color: "var(--texto-2)" }, itemStyle: { color: "var(--texto)" }, cursor: { fill: "var(--neutro-suave)" },
};

/** Medidor de 0 a 100 em semicírculo. A cor segue a faixa e o texto sempre diz a faixa. */
export function Medidor({ valor, faixa, tamanho = 220 }: { valor: number; faixa: string; tamanho?: number }) {
  const r = 80;
  const comprimento = Math.PI * r;
  const cor = corPontuacao(valor);
  return (
    <figure className="flex flex-col items-center" aria-label={`Pontuação ${valor} de 100, ${faixa}`}>
      <svg viewBox="0 0 200 116" width={tamanho} role="img" aria-hidden>
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--fundo-2)" strokeWidth="14" strokeLinecap="round" />
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={cor} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={comprimento} strokeDashoffset={comprimento * (1 - valor / 100)} style={{ transition: "stroke-dashoffset 1s ease-out" }} />
        <text x="100" y="88" textAnchor="middle" fontSize="40" fontWeight="600" fill="var(--texto)">{valor}</text>
        <text x="100" y="108" textAnchor="middle" fontSize="11" fill="var(--texto-3)">de 100</text>
      </svg>
      <figcaption className="mt-1 text-sm font-medium" style={{ color: cor }}>{faixa}</figcaption>
    </figure>
  );
}

export function RadarCategorias({ dados }: { dados: { nome: string; pontuacao: number | null }[] }) {
  const curto: Record<string, string> = {
    "Segurança de rede": "Rede", "Proteção de dispositivos": "Dispositivos", "Backup e recuperação": "Backup", "Controle de acessos": "Acessos",
    "Segurança de e-mails": "E-mail", "Gestão de segurança": "Gestão", "Proteção de dados": "Dados", "Continuidade operacional": "Continuidade",
  };
  const pontos = dados.map((d) => ({ nome: curto[d.nome] ?? d.nome, valor: d.pontuacao ?? 0, semDado: d.pontuacao === null }));
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer>
        <RadarChart data={pontos} outerRadius="68%" margin={{ top: 8, right: 36, bottom: 8, left: 36 }}>
          <PolarGrid stroke="var(--borda)" />
          <PolarAngleAxis dataKey="nome" tick={{ ...eixo, fontSize: 11 }} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Radar dataKey="valor" name="Pontuação" stroke="var(--serie-1)" strokeWidth={2} fill="var(--serie-1)" fillOpacity={0.18}
            dot={{ r: 4, fill: "var(--serie-1)", stroke: "var(--cartao)", strokeWidth: 2 }} />
          <Tooltip {...estiloDica} formatter={(v, _n, p) => [(p.payload as { semDado: boolean }).semDado ? "Não verificado" : `${v}/100`, "Pontuação"]} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras horizontais por categoria, com o valor escrito e cor pela faixa. */
export function BarrasCategorias({ dados }: { dados: { nome: string; pontuacao: number | null }[] }) {
  const pontos = dados.map((d) => ({ nome: d.nome, valor: d.pontuacao ?? 0, rotulo: d.pontuacao === null ? "Não verificado" : String(d.pontuacao), cor: corPontuacao(d.pontuacao) }));
  return (
    <div className="w-full" style={{ height: pontos.length * 38 + 20 }}>
      <ResponsiveContainer>
        <BarChart data={pontos} layout="vertical" margin={{ left: 8, right: 48, top: 4, bottom: 4 }} barCategoryGap={8}>
          <XAxis type="number" domain={[0, 100]} hide />
          <YAxis type="category" dataKey="nome" width={170} tick={eixo} axisLine={false} tickLine={false} />
          <Tooltip {...estiloDica} formatter={(_v, _n, p) => [(p.payload as { rotulo: string }).rotulo, "Pontuação"]} />
          <Bar dataKey="valor" radius={[0, 4, 4, 0]} background={{ fill: "var(--fundo-2)", radius: 4 }} isAnimationActive
            shape={(props: unknown) => {
              const p = props as { x: number; y: number; width: number; height: number; payload: { cor: string } };
              return <rect x={p.x} y={p.y} width={Math.max(0, p.width)} height={p.height} rx={4} fill={p.payload.cor} />;
            }}>
            <LabelList dataKey="rotulo" position="right" fill="var(--texto-2)" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LinhaEvolucao({ dados }: { dados: { data: string; pontuacao: number }[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <LineChart data={dados} margin={{ left: -12, right: 16, top: 16, bottom: 4 }}>
          <CartesianGrid stroke="var(--borda)" strokeDasharray="0" vertical={false} />
          <XAxis dataKey="data" tick={eixo} axisLine={false} tickLine={false} interval={0} padding={{ left: 56, right: 56 }} />
          <YAxis domain={[0, 100]} tick={eixo} axisLine={false} tickLine={false} />
          <Tooltip {...estiloDica} cursor={{ stroke: "var(--borda-forte)" }} formatter={(v) => [`${v}/100`, "Pontuação"]} />
          <Line dataKey="pontuacao" stroke="var(--serie-1)" strokeWidth={2} dot={{ r: 5, fill: "var(--serie-1)", stroke: "var(--cartao)", strokeWidth: 2 }}
            activeDot={{ r: 6 }}>
            <LabelList dataKey="pontuacao" position="top" fill="var(--texto-2)" fontSize={12} />
          </Line>
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Comparação entre dois diagnósticos: legenda, valores escritos e tabela (exigência de contraste no tema claro). */
export function ComparacaoCategorias({ dados, rotuloA, rotuloB }: { dados: { nome: string; a: number | null; b: number | null }[]; rotuloA: string; rotuloB: string }) {
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-sm text-texto-2">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: "var(--serie-2)" }} />{rotuloA}</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: "var(--serie-1)" }} />{rotuloB}</span>
      </div>
      <div className="h-80 w-full">
        <ResponsiveContainer>
          <BarChart data={dados.map((d) => ({ ...d, a: d.a ?? 0, b: d.b ?? 0 }))} margin={{ left: -12, right: 8, top: 18, bottom: 4 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid stroke="var(--borda)" vertical={false} />
            <XAxis dataKey="nome" tick={{ ...eixo, fontSize: 11 }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={60} />
            <YAxis domain={[0, 100]} tick={eixo} axisLine={false} tickLine={false} />
            <Tooltip {...estiloDica} />
            <Bar dataKey="a" name={rotuloA} fill="var(--serie-2)" radius={[4, 4, 0, 0]}><LabelList dataKey="a" position="top" fill="var(--texto-3)" fontSize={10} /></Bar>
            <Bar dataKey="b" name={rotuloB} fill="var(--serie-1)" radius={[4, 4, 0, 0]}><LabelList dataKey="b" position="top" fill="var(--texto-3)" fontSize={10} /></Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
