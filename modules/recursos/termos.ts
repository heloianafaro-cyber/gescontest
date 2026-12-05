import { termos } from "@/modules/torneios/exibicao";

// Parte 62: textos dos recursos conforme a modalidade (jogo, combate, prova ou partida), com o artigo certo.
export function termosRecurso(formato: string | null | undefined) {
  const t = termos(formato);
  const fem = formato === "MARCA" || formato === "MENTE";
  return {
    ...t,
    fem,
    este: `${fem ? "esta" : "este"} ${t.jogo}`,
    Este: `${fem ? "Esta" : "Este"} ${t.jogo}`,
    neste: `${fem ? "nesta" : "neste"} ${t.jogo}`,
    deste: `${fem ? "desta" : "deste"} ${t.jogo}`,
    osJogos: `${fem ? "as" : "os"} ${t.jogos}`,
    cancelado: fem ? "cancelada" : "cancelado",
  };
}
