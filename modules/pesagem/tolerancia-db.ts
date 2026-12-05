import { prisma } from "@/lib/prisma";

// RN313: tem direito à tolerância o atleta inscrito numa luta individual da mesma modalidade-mãe, no mesmo evento,
// que já passou pela pesagem oficial do individual. Sem modalidade-mãe, ninguém tem direito.
export async function atletasComDireito(eventoId: number, maeId: number | null, atletaIds: number[]): Promise<Set<number>> {
  if (maeId === null || atletaIds.length === 0) return new Set();
  const linhas = await prisma.equipeAtleta.findMany({
    where: {
      atletaId: { in: atletaIds },
      pesoConfirmado: true,
      equipe: { modalidade: { eventoId, maeId, tipo: "INDIVIDUAL", formatoPlacar: "LUTA" } },
    },
    select: { atletaId: true },
  });
  return new Set(linhas.map((l) => l.atletaId));
}
