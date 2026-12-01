import { prisma } from "@/lib/prisma";
import { chaveDia } from "@/modules/publico/formato";

export type ProvaDoEvento = { torneioId: number; dia: string | null; status: "ENCERRADA" | "AGENDADA" };

// RN289: situação das provas de marca do evento para o boletim. A prova está encerrada quando tem
// participantes e todos têm marca ou foram marcados como "sem marca". O dia vem da janela do torneio (RN284).
export async function provasDoEvento(eventoId: number): Promise<ProvaDoEvento[]> {
  const torneios = await prisma.torneio.findMany({
    where: { modalidade: { eventoId, formatoPlacar: "MARCA" } },
    select: { id: true, janelaInicio: true, participantes: { select: { marca: true, semMarca: true } } },
  });
  return torneios
    .filter((t) => t.participantes.length > 0)
    .map((t) => {
      const pendentes = t.participantes.filter((p) => p.marca === null && !p.semMarca).length;
      return {
        torneioId: t.id,
        dia: t.janelaInicio ? chaveDia(t.janelaInicio) : null,
        status: pendentes === 0 ? "ENCERRADA" : "AGENDADA",
      };
    });
}

// Statuses por dia, no mesmo formato usado para os jogos (provas sem janela só entram no boletim final).
export function statusDasProvasPorDia(provas: ProvaDoEvento[]): Map<string, { status: string }[]> {
  const m = new Map<string, { status: string }[]>();
  for (const p of provas) {
    if (!p.dia) continue;
    m.set(p.dia, [...(m.get(p.dia) ?? []), { status: p.status }]);
  }
  return m;
}
