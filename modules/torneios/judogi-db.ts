import { prisma } from "@/lib/prisma";
import { corOposta, sortearCor, type CorJudogi } from "./judogi";

// RN310: sorteia a cor do judogi dos combates de luta que já têm os dois lados definidos e ainda não têm cor.
// Só grava quando a cor ainda está vazia, então o sorteio feito uma vez nunca muda.
export async function sortearJudogiPendentes(filtroDisputa: object): Promise<void> {
  const pendentes = await prisma.partida.findMany({
    where: {
      corJudogiA: null,
      equipeAId: { not: null },
      equipeBId: { not: null },
      disputa: { ...filtroDisputa, status: { not: "CANCELADA" }, torneio: { modalidade: { formatoPlacar: "LUTA" } } },
    },
    select: { disputaId: true },
  });
  for (const x of pendentes) {
    await prisma.partida.updateMany({ where: { disputaId: x.disputaId, corJudogiA: null }, data: { corJudogiA: sortearCor() } });
  }
}

export async function corDoCombate(disputaId: number): Promise<{ a: CorJudogi; b: CorJudogi } | null> {
  await sortearJudogiPendentes({ id: disputaId });
  const p = await prisma.partida.findUnique({ where: { disputaId }, select: { corJudogiA: true } });
  if (!p?.corJudogiA) return null;
  const a = p.corJudogiA as CorJudogi;
  return { a, b: corOposta(a) };
}
