// Limite de tentativas em memória (janela deslizante). Suficiente para uma instância;
// em várias instâncias, trocar por Redis mantendo a mesma interface.

const baldes = new Map<string, number[]>();

export interface ResultadoLimite {
  permitido: boolean;
  restantes: number;
  tenteEmSegundos: number;
}

export function limitar(chave: string, maximo: number, janelaMs: number): ResultadoLimite {
  const agora = Date.now();
  const lista = (baldes.get(chave) ?? []).filter((t) => agora - t < janelaMs);
  if (lista.length >= maximo) {
    baldes.set(chave, lista);
    return { permitido: false, restantes: 0, tenteEmSegundos: Math.ceil((janelaMs - (agora - lista[0])) / 1000) };
  }
  lista.push(agora);
  baldes.set(chave, lista);
  if (baldes.size > 50_000) {
    for (const [k, v] of baldes) if (v.every((t) => agora - t >= janelaMs)) baldes.delete(k);
  }
  return { permitido: true, restantes: maximo - lista.length, tenteEmSegundos: 0 };
}

export function limparLimite(chave: string): void {
  baldes.delete(chave);
}
