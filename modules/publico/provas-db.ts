import { prisma } from "@/lib/prisma";

export type ProvaAgendada = {
  torneioId: number;
  modalidadeId: number;
  modalidade: string;
  torneio: string;
  inicio: Date;
  fim: Date;
  local: string | null;
};

// RN284-RN286: provas de marca com horário (janela do torneio inteiro). Só nomes de modalidade, torneio e local.
// Filtro opcional: um torneio, uma modalidade, uma delegação ou uma equipe participante.
export async function provasAgendadas(
  filtro: { eventoId?: number; modalidadeId?: number; torneioId?: number; delegacaoId?: number; equipeId?: number }
): Promise<ProvaAgendada[]> {
  const torneios = await prisma.torneio.findMany({
    where: {
      janelaInicio: { not: null },
      janelaFim: { not: null },
      ...(filtro.torneioId ? { id: filtro.torneioId } : {}),
      modalidade: {
        formatoPlacar: "MARCA",
        ...(filtro.eventoId ? { eventoId: filtro.eventoId } : {}),
        ...(filtro.modalidadeId ? { id: filtro.modalidadeId } : {}),
      },
      ...(filtro.delegacaoId ? { participantes: { some: { equipe: { delegacaoId: filtro.delegacaoId } } } } : {}),
      ...(filtro.equipeId ? { participantes: { some: { equipeId: filtro.equipeId } } } : {}),
    },
    orderBy: [{ janelaInicio: "asc" }, { id: "asc" }],
    select: {
      id: true,
      nome: true,
      modalidadeId: true,
      janelaInicio: true,
      janelaFim: true,
      janelaLocalId: true,
      modalidade: { select: { nome: true, mae: { select: { nome: true } } } },
    },
  });
  const ids = [...new Set(torneios.map((t) => t.janelaLocalId).filter((v): v is number => v !== null))];
  const locais = ids.length > 0 ? await prisma.local.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } }) : [];
  const nomeLocal = new Map(locais.map((l) => [l.id, l.nome]));

  return torneios.map((t) => ({
    torneioId: t.id,
    modalidadeId: t.modalidadeId,
    modalidade: t.modalidade.mae ? `${t.modalidade.mae.nome} — ${t.modalidade.nome}` : t.modalidade.nome,
    torneio: t.nome,
    inicio: t.janelaInicio as Date,
    fim: t.janelaFim as Date,
    local: t.janelaLocalId !== null ? (nomeLocal.get(t.janelaLocalId) ?? null) : null,
  }));
}
