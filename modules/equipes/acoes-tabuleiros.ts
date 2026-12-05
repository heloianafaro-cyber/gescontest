"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { delegacaoDoChefe } from "@/modules/eventos/lista-delegacao";
import { lerOrdemTabuleiros } from "./tabuleiros";
import { categoriasDoJson, validarEscalacao } from "@/modules/torneios/judo-equipes";

// RN295 (xadrez) e RN306 (judô por equipes): o chefe de delegação define a escalação da equipe.
// No xadrez, 1 = primeiro tabuleiro; no judô, o número é a categoria de peso do confronto (1 = a mais leve).
export async function salvarOrdemTabuleiros(equipeId: number, formData: FormData) {
  // A escalação fica dentro de "Equipes" do evento da delegação (RN299).
  const delegacao = await delegacaoDoChefe();
  const base = delegacao?.eventoId ? `/tecnico/equipes/${delegacao.eventoId}` : "/tecnico/equipes";
  const erro = (msg: string): never => redirect(`${base}?erro=${encodeURIComponent(msg)}`);
  if (!delegacao) erro("Sua conta ainda não está ligada a uma delegação.");

  const equipe = await prisma.equipe.findFirst({
    where: {
      id: equipeId,
      delegacaoId: delegacao!.id,
      modalidade: { tipo: "COLETIVA", formatoPlacar: { in: ["MENTE", "LUTA"] } },
    },
    select: {
      id: true,
      naipe: true,
      modalidade: {
        select: { formatoPlacar: true, torneios: { select: { naipe: true, categoriasEquipe: true } } },
      },
      atletas: { select: { atletaId: true, pesoKg: true, toleranciaKg: true, atleta: { select: { nome: true } } } },
    },
  });
  if (!equipe) erro("Equipe não encontrada na sua delegação.");

  const ids = equipe!.atletas.map((a) => a.atletaId);
  const r = lerOrdemTabuleiros(formData.entries(), ids);
  if ("erro" in r) erro(r.erro);

  const ordem = (r as { ordem: Map<number, number | null> }).ordem;

  // RN306: judô por equipes: a categoria vem do torneio da equipe e o peso do atleta precisa caber nela.
  if (equipe!.modalidade.formatoPlacar === "LUTA") {
    const torneio = equipe!.modalidade.torneios.find(
      (t) => (!t.naipe || t.naipe === equipe!.naipe) && categoriasDoJson(t.categoriasEquipe).length > 0
    );
    if (!torneio) erro("O coordenador ainda não definiu as categorias do confronto por equipes.");
    const msg = validarEscalacao(
      categoriasDoJson(torneio!.categoriasEquipe),
      equipe!.atletas.map((a) => ({ id: a.atletaId, nome: a.atleta.nome, pesoKg: a.pesoKg != null ? Number(a.pesoKg) - Number(a.toleranciaKg ?? 0) : null })),
      ordem
    );
    if (msg) erro(msg);
  }

  await prisma.$transaction(
    ids.map((atletaId) =>
      prisma.equipeAtleta.updateMany({ where: { equipeId, atletaId }, data: { tabuleiro: ordem.get(atletaId) ?? null } })
    )
  );
  revalidatePath(base);
  redirect(`${base}?ok=${encodeURIComponent("Escalação salva.")}`);
}

