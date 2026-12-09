import { Esqueleto } from "@/components/ui";

export default function Carregando() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando">
      <Esqueleto className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Esqueleto key={i} className="h-28" />)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><Esqueleto className="h-72" /><Esqueleto className="h-72" /></div>
    </div>
  );
}
