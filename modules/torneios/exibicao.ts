// Textos de exibição que dependem do tipo de modalidade (sem acesso ao banco).

// Nas lutas (judô, jiu-jitsu, karatê, taekwondo) não há "jogos", há "combates".
export function termos(formato: string | null | undefined) {
  const luta = formato === "LUTA";
  const marca = formato === "MARCA"; // RN266: provas de marca não têm jogos, têm provas
  const mente = formato === "MENTE"; // RN272: esportes da mente têm partidas
  return {
    jogo: luta ? "combate" : marca ? "prova" : mente ? "partida" : "jogo",
    jogos: luta ? "combates" : marca ? "provas" : mente ? "partidas" : "jogos",
    Jogo: luta ? "Combate" : marca ? "Prova" : mente ? "Partida" : "Jogo",
    Jogos: luta ? "Combates" : marca ? "Provas" : mente ? "Partidas" : "Jogos",
  };
}

// RN273: nos esportes da mente os pontos são guardados em meios-pontos (vitória 2, empate 1, derrota 0)
// e aparecem como 1, ½, 0. Ex.: 5 → "2½".
export function pontosTexto(pontos: number, formato: string | null | undefined): string {
  if (formato !== "MENTE") return String(pontos);
  const inteiro = Math.floor(pontos / 2);
  const meio = pontos % 2 === 1;
  if (!meio) return String(inteiro);
  return inteiro === 0 ? "½" : `${inteiro}½`;
}

const FORMAS: Record<string, string> = {
  IPPON: "Ippon",
  IMOBILIZACAO: "Imobilização",
  PONTOS: "Pontos",
  FINALIZACAO: "Finalização",
  DECISAO: "Decisão",
  DESCLASSIFICACAO: "Desclassificação",
  WO: "W.O.",
};

type PartidaResumo = {
  placarA: number | null;
  placarB: number | null;
  vencedorId: number | null;
  equipeAId: number | null;
  equipeBId: number | null;
  formaVitoria: string | null;
  penaltisA: number | null;
  penaltisB: number | null;
  decididoPor?: string | null;
};

// Texto do resultado ao lado do confronto. Luta: "Vencedor: Fulano" (e "(10x0)" só quando a vitória foi por pontos).
// Demais formatos: "2 x 1" (com os pênaltis, se houve).
export function resumoResultado(
  formato: string | null,
  status: string,
  p: PartidaResumo | null | undefined,
  nomeA: string | null | undefined,
  nomeB: string | null | undefined
): string | null {
  if (!p || (status !== "ENCERRADA" && status !== "WO")) return null;

  if (formato === "LUTA") {
    if (p.vencedorId === null) return null;
    const venceuA = p.vencedorId === p.equipeAId;
    const nome = (venceuA ? nomeA : nomeB) ?? "—";
    let texto = `Vencedor: ${nome}`;
    if (p.formaVitoria === "PONTOS" && p.placarA !== null && p.placarB !== null) {
      texto += ` (${venceuA ? p.placarA : p.placarB}x${venceuA ? p.placarB : p.placarA})`;
    }
    // Luta por equipes: combates vencidos de cada lado (RN307).
    if (p.formaVitoria !== "PONTOS" && p.placarA !== null && p.placarB !== null) {
      texto += ` (${venceuA ? p.placarA : p.placarB}x${venceuA ? p.placarB : p.placarA})`;
    }
    if (p.formaVitoria && FORMAS[p.formaVitoria]) texto += ` · ${FORMAS[p.formaVitoria]}`;
    if (p.decididoPor === "GOLDEN_SCORE") texto += " · Golden score";
    return texto;
  }

  if (p.placarA === null || p.placarB === null) return null;
  if (formato === "MENTE_EQUIPES") {
    // RN296: xadrez por equipes mostra os pontos de tabuleiro (guardados em meios-pontos), ex.: 2½–1½.
    const a = pontosTexto(p.placarA, "MENTE");
    const b = pontosTexto(p.placarB, "MENTE");
    let t = `${a}–${b}`;
    if (p.placarA === p.placarB && p.vencedorId !== null) t += ` (desempate: ${p.vencedorId === p.equipeAId ? nomeA : nomeB})`;
    return status === "WO" ? t + " · W.O." : t;
  }
  if (formato === "MENTE") {
    // Notação do xadrez: 1–0, ½–½, 0–1.
    let t = p.placarA === p.placarB ? "½–½" : p.placarA > p.placarB ? "1–0" : "0–1";
    if (p.placarA === p.placarB && p.vencedorId !== null) t += ` (desempate: ${p.vencedorId === p.equipeAId ? nomeA : nomeB})`;
    return status === "WO" ? t + " · W.O." : t;
  }
  let texto = `${p.placarA} x ${p.placarB}`;
  if (p.penaltisA !== null && p.penaltisB !== null) texto += ` (pên. ${p.penaltisA} x ${p.penaltisB})`;
  if (status === "WO") texto += " · W.O.";
  return texto;
}
