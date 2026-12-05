// RN310: cor do judogi. Sorteada por combate/confronto (azul ou branco); a equipe toda usa a mesma cor.
export type CorJudogi = "AZUL" | "BRANCO";

export function sortearCor(aleatorio: () => number = Math.random): CorJudogi {
  return aleatorio() < 0.5 ? "AZUL" : "BRANCO";
}

export function corOposta(c: CorJudogi): CorJudogi {
  return c === "AZUL" ? "BRANCO" : "AZUL";
}

export function rotuloCor(c: string): string {
  return c === "AZUL" ? "azul" : "branco";
}
