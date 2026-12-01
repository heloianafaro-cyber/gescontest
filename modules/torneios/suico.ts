// RN276: emparelhamento do sistema suíço. Sem acesso ao banco (fácil de testar).
// Regras: pontuação parecida se enfrenta, ninguém repete adversário, as cores se alternam,
// com número ímpar uma pessoa fica de folga (vale 1 ponto), no máximo uma vez por participante.

export type JogadorSuico = {
  id: number;
  ordem: number; // posição na lista própria do torneio (RN277)
  pontos: number; // em meios-pontos
  brancas: number; // quantas vezes jogou de brancas (lado A)
  pretas: number;
  teveFolga: boolean;
};

export type Emparelhamento = {
  confrontos: { brancas: number; pretas: number }[];
  folga: number | null;
};

export const chaveDoPar = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

function ordenar(js: JogadorSuico[]) {
  return [...js].sort((x, y) => y.pontos - x.pontos || x.ordem - y.ordem);
}

// Quem joga de brancas: quem tem menos brancas a mais que pretas; empate: o de melhor posição.
function definirCores(x: JogadorSuico, y: JogadorSuico) {
  const dx = x.brancas - x.pretas;
  const dy = y.brancas - y.pretas;
  if (dx < dy) return { brancas: x.id, pretas: y.id };
  if (dy < dx) return { brancas: y.id, pretas: x.id };
  return x.ordem <= y.ordem ? { brancas: x.id, pretas: y.id } : { brancas: y.id, pretas: x.id };
}

// Tenta emparelhar todos (busca com retrocesso). Para cada primeiro da fila, prefere o adversário
// da metade de baixo do mesmo grupo de pontos (1º x 3º num grupo de 4; 1º x 4º num grupo de 6...).
function parear(fila: JogadorSuico[], jaJogaram: Set<string>): { brancas: number; pretas: number }[] | null {
  if (fila.length === 0) return [];
  const [x, ...resto] = fila;
  const mesmoGrupo = fila.filter((j) => j.pontos === x.pontos).length;
  const preferido = Math.min(Math.floor(mesmoGrupo / 2), fila.length - 1) - 1; // índice em "resto"
  const indices = resto.map((_, i) => i).sort((i, j) => Math.abs(i - preferido) - Math.abs(j - preferido) || i - j);
  for (const i of indices) {
    const y = resto[i];
    if (jaJogaram.has(chaveDoPar(x.id, y.id))) continue;
    const sobra = resto.filter((_, k) => k !== i);
    const demais = parear(sobra, jaJogaram);
    if (demais) return [definirCores(x, y), ...demais];
  }
  return null;
}

export function emparelhar(jogadores: JogadorSuico[], jaJogaram: Set<string>): Emparelhamento | null {
  const fila = ordenar(jogadores);
  if (fila.length < 2) return null;
  if (fila.length % 2 === 0) {
    const confrontos = parear(fila, jaJogaram);
    return confrontos ? { confrontos, folga: null } : null;
  }
  // Folga: de baixo para cima, o primeiro que ainda não folgou e que deixa os demais emparelháveis.
  for (let i = fila.length - 1; i >= 0; i--) {
    if (fila[i].teveFolga) continue;
    const confrontos = parear(fila.filter((_, k) => k !== i), jaJogaram);
    if (confrontos) return { confrontos, folga: fila[i].id };
  }
  return null;
}

// Limite de rodadas: no máximo N-1, para ninguém precisar repetir adversário. Mesmo assim, perto do limite
// o sistema pode não achar emparelhamento válido; nesse caso avisa o coordenador.
export function maximoDeRodadas(participantes: number) {
  return Math.max(1, participantes - 1);
}
