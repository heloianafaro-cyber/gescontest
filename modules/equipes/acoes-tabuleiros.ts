"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { delegacaoDoChefe } from "@/modules/eventos/lista-delegacao";
import { lerOrdemTabuleiros } from "./tabuleiros";

// RN295: o chefe de delegação define a ordem dos tabuleiros da equipe (1 = primeiro tabuleiro).
export async function salvarOrdemTabuleiros(equipeId: number, formData: FormData) {
  // A escalação fica dentro de "Equipes" do evento da delegação (RN299).
  const delegacao = await delegacaoDoChefe();
  const base = delegacao?.eventoId ? `/tecnico/equipes/${delegacao.eventoId}` : "/tecnico/equipes";
  const erro = (msg: string): never => redirect(`${base}?erro=${encodeURIComponent(msg)}`);
  if (!delegacao) erro("Sua conta ainda não está ligada a uma delegação.");

  const equipe = await prisma.equipe.findFirst({
    where: { id: equipeId, delegacaoId: delegacao!.id, modalidade: { formatoPlacar: "MENTE", tipo: "COLETIVA" } },
    select: { id: true, atletas: { select: { atletaId: true } } },
  });
  if (!equipe) erro("Equipe não encontrada na sua delegação.");

  const ids = equipe!.atletas.map((a) => a.atletaId);
  const r = lerOrdemTabuleiros(formData.entries(), ids);
  if ("erro" in r) erro(r.erro);

  const ordem = (r as { ordem: Map<number, number | null> }).ordem;
  await prisma.$transaction(
    ids.map((atletaId) =>
      prisma.equipeAtleta.updateMany({ where: { equipeId, atletaId }, data: { tabuleiro: ordem.get(atletaId) ?? null } })
    )
  );
  revalidatePath(base);
  redirect(`${base}?ok=${encodeURIComponent("Ordem dos tabuleiros salva.")}`);
}
