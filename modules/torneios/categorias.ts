// RN271 + RN280: as modalidades se dividem em categorias.
// Combates (lutas), Provas (marca), Esportes da mente (partidas) e, entre os jogos com placar,
// o tipo de esporte: invasão, rede e parede, alvo.

export type Categoria = "INVASAO" | "REDE" | "ALVO" | "COMBATES" | "PROVAS" | "MENTE";
export type TipoJogo = "INVASAO" | "REDE" | "ALVO";

export const CATEGORIAS: { valor: Categoria; slug: string; rotulo: string; titulo: string; descricao: string }[] = [
  { valor: "INVASAO", slug: "invasao", rotulo: "Invasão", titulo: "Jogos de invasão e resultados", descricao: "Futsal, futebol, basquete, handebol, queimada..." },
  { valor: "REDE", slug: "rede", rotulo: "Rede e parede", titulo: "Jogos de rede e parede e resultados", descricao: "Vôlei, tênis de mesa, badminton, tênis..." },
  { valor: "ALVO", slug: "alvo", rotulo: "Alvo", titulo: "Jogos de alvo e resultados", descricao: "Bocha, tiro com arco, boliche..." },
  { valor: "COMBATES", slug: "combates", rotulo: "Combates", titulo: "Combates e resultados", descricao: "Lutas, por categoria de peso, idade ou faixa" },
  { valor: "PROVAS", slug: "provas", rotulo: "Provas", titulo: "Provas e resultados", descricao: "Provas de tempo, distância ou peso" },
  { valor: "MENTE", slug: "mente", rotulo: "Esportes da mente", titulo: "Partidas e resultados", descricao: "Xadrez, damas, dominó" },
];

// RN280: sem tipo escolhido, o sistema sugere: por sets → rede; demais → invasão.
export function tipoDoJogo(formato: string | null | undefined, tipoJogo?: string | null): TipoJogo {
  if (tipoJogo === "INVASAO" || tipoJogo === "REDE" || tipoJogo === "ALVO") return tipoJogo;
  return formato === "SETS" ? "REDE" : "INVASAO";
}

export function categoriaDoFormato(formato: string | null | undefined, tipoJogo?: string | null): Categoria {
  if (formato === "LUTA") return "COMBATES";
  if (formato === "MARCA") return "PROVAS";
  if (formato === "MENTE") return "MENTE";
  return tipoDoJogo(formato, tipoJogo); // CORRIDO, SETS e sem placar
}

export function categoriaDoSlug(slug: string | null | undefined): Categoria | null {
  return CATEGORIAS.find((c) => c.slug === slug)?.valor ?? null;
}

export function dadosDaCategoria(c: Categoria) {
  return CATEGORIAS.find((x) => x.valor === c)!;
}
