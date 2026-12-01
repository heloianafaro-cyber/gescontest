import { prisma } from "@/lib/prisma";
import { formatarMarca, rankearMarcas } from "@/modules/torneios/marcas";

export type MarcasPublicas = {
  linhas: { posicao: number; nome: string; delegacao: string; marca: string; bateria: number | null; raia: number | null }[];
  semMarca: { nome: string; delegacao: string }[];
  pendentes: number;
  baterias: { numero: number | null; itens: { raia: number | null; nome: string; delegacao: string }[] }[];
};

// RN263, RN270: resultado público de uma prova de marca e composição das baterias, só com nomes de equipes e delegações.
// Null se o torneio não for de prova de marca.
export async function marcasDoTorneio(torneioId: number): Promise<MarcasPublicas | null> {
  const t = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: {
      modalidade: { select: { formatoPlacar: true, marcaMenorMelhor: true } },
      participantes: {
        select: { equipeId: true, marca: true, semMarca: true, bateria: true, raia: true, equipe: { select: { nome: true, delegacao: { select: { nome: true } } } } },
      },
    },
  });
  if (!t || t.modalidade.formatoPlacar !== "MARCA") return null;
  const menor = t.modalidade.marcaMenorMelhor ?? false;
  const info = new Map(
    t.participantes.map((p) => [p.equipeId, { nome: p.equipe.nome, delegacao: p.equipe.delegacao.nome, bateria: p.bateria, raia: p.raia }])
  );
  const r = rankearMarcas(t.participantes, menor);

  const comBateria = t.participantes.some((p) => p.bateria !== null);
  const numeros = [...new Set(t.participantes.map((p) => p.bateria))].sort((a, b) => (a ?? 9999) - (b ?? 9999));
  const baterias = comBateria
    ? numeros.map((n) => ({
        numero: n,
        itens: t.participantes
          .filter((p) => p.bateria === n)
          .sort((a, b) => (a.raia ?? 9999) - (b.raia ?? 9999) || a.equipe.nome.localeCompare(b.equipe.nome, "pt-BR"))
          .map((p) => ({ raia: p.raia, nome: p.equipe.nome, delegacao: p.equipe.delegacao.nome })),
      }))
    : [];

  return {
    linhas: r.linhas.map((l) => {
      const i = info.get(l.equipeId)!;
      return { posicao: l.posicao, nome: i.nome, delegacao: i.delegacao, marca: formatarMarca(l.marca, menor), bateria: i.bateria, raia: i.raia };
    }),
    semMarca: r.semMarca.map((id) => ({ nome: info.get(id)!.nome, delegacao: info.get(id)!.delegacao })),
    pendentes: r.pendentes.length,
    baterias,
  };
}
