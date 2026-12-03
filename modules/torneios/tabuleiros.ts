// RN296: resultado de um confronto de xadrez por equipes, tabuleiro a tabuleiro (sem acesso ao banco).
// Os pontos de tabuleiro são guardados em meios-pontos: vitória = 2, empate = 1, derrota = 0 (⇒ 1, ½, 0).

export type ResultadoTabuleiro = "A" | "B" | "EMPATE";

export type LinhaTabuleiro = {
  tabuleiro: number;
  resultado: ResultadoTabuleiro | null;
  atletaAId: number | null;
  atletaBId: number | null;
};

export function interpretarTabuleiros(
  total: number,
  linhas: LinhaTabuleiro[]
): { erro: string } | { placarA: number; placarB: number; linhas: LinhaTabuleiro[] } {
  let a = 0;
  let b = 0;
  const usadosA = new Set<number>();
  const usadosB = new Set<number>();
  for (let n = 1; n <= total; n++) {
    const l = linhas.find((x) => x.tabuleiro === n);
    if (!l || l.resultado === null) return { erro: `Informe o resultado do tabuleiro ${n}.` };
    if (l.atletaAId !== null) {
      if (usadosA.has(l.atletaAId)) return { erro: "Um atleta não pode jogar em dois tabuleiros da mesma equipe." };
      usadosA.add(l.atletaAId);
    }
    if (l.atletaBId !== null) {
      if (usadosB.has(l.atletaBId)) return { erro: "Um atleta não pode jogar em dois tabuleiros da mesma equipe." };
      usadosB.add(l.atletaBId);
    }
    if (l.resultado === "A") a += 2;
    else if (l.resultado === "B") b += 2;
    else {
      a += 1;
      b += 1;
    }
  }
  return { placarA: a, placarB: b, linhas: linhas.filter((x) => x.tabuleiro >= 1 && x.tabuleiro <= total) };
}

// Meios-pontos em texto: 5 → "2½", 1 → "½", 4 → "2".
export function meiosPontosTexto(meios: number): string {
  const inteiro = Math.floor(meios / 2);
  if (meios % 2 === 0) return String(inteiro);
  return inteiro === 0 ? "½" : `${inteiro}½`;
}
