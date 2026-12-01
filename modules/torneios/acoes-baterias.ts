"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { situacaoInscricao } from "@/modules/eventos/inscricoes";
import { bloqueioDoSorteio } from "@/modules/eventos/conferencia-sorteio";
import { distribuirBateriasAuto, validarBaterias } from "./baterias";

function lerInteiro(valor: FormDataEntryValue | null): number | null | "erro" {
  const t = String(valor ?? "").trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isInteger(n) ? n : "erro";
}

async function carregar(eventoId: number, modalidadeId: number, torneioId: number) {
  await exigirCoordenadorDoEvento(eventoId);
  const torneio = await prisma.torneio.findFirst({
    where: { id: torneioId, modalidadeId, modalidade: { eventoId, formatoPlacar: "MARCA" } },
    select: { raias: true, modalidade: { select: { evento: true } }, participantes: { select: { equipeId: true, marca: true, semMarca: true } } },
  });
  if (!torneio) notFound();
  return torneio;
}

function atualizar(rotas: string[]) {
  for (const r of rotas) revalidatePath(r);
}

// RN267, RN268: sorteia as baterias e as raias. Só enquanto nenhuma marca foi lançada.
export async function sortearBaterias(eventoId: number, modalidadeId: number, torneioId: number, volta: string, formData: FormData) {
  const torneio = await carregar(eventoId, modalidadeId, torneioId);
  const raias = lerInteiro(formData.get("raias"));
  if (raias === "erro" || (raias !== null && (raias < 1 || raias > 100))) {
    redirect(`${volta}?erro=${encodeURIComponent("Informe o número de raias com um inteiro de 1 a 100, ou deixe vazio se a prova não usa raias.")}`);
  }
  // RN166 e RN177/RN197: as mesmas regras do sorteio: só depois do prazo de inscrição, da conferência e do recurso.
  if (situacaoInscricao(torneio.modalidade.evento).aberta) {
    redirect(`${volta}?erro=${encodeURIComponent("O sorteio das baterias só pode ser feito depois do fim do prazo de inscrição do evento.")}`);
  }
  const bloqueio = await bloqueioDoSorteio(torneio.modalidade.evento);
  if (bloqueio) redirect(`${volta}?erro=${encodeURIComponent(bloqueio)}`);
  if (torneio.participantes.length === 0) redirect(`${volta}?erro=${encodeURIComponent("Ninguém inscrito nesta prova ainda.")}`);
  if (torneio.participantes.some((p) => p.marca !== null || p.semMarca)) {
    redirect(`${volta}?erro=${encodeURIComponent("Já há marcas lançadas. Ajuste as baterias à mão, na tabela abaixo.")}`);
  }

  const posicoes = distribuirBateriasAuto(torneio.participantes.map((p) => p.equipeId), raias);
  await prisma.$transaction([
    prisma.torneio.update({ where: { id: torneioId }, data: { raias, sorteioEm: new Date() } }),
    ...posicoes.map((p) =>
      prisma.torneioEquipe.update({
        where: { torneioId_equipeId: { torneioId, equipeId: p.equipeId } },
        data: { bateria: p.bateria, raia: raias === null ? null : p.raia }, // sem raias (salto, arremesso): só a bateria vale
      })
    ),
  ]);
  atualizar([volta, `/classificacao/${eventoId}/${torneioId}`]);
  redirect(`${volta}?ok=${encodeURIComponent("Baterias sorteadas.")}`);
}

// RN269: ajuste manual de bateria e raia. Vale a qualquer momento.
export async function salvarBaterias(eventoId: number, modalidadeId: number, torneioId: number, volta: string, formData: FormData) {
  const torneio = await carregar(eventoId, modalidadeId, torneioId);
  const entradas: { equipeId: number; bateria: number | null; raia: number | null }[] = [];
  for (const p of torneio.participantes) {
    const bateria = lerInteiro(formData.get(`bateria_${p.equipeId}`));
    const raia = lerInteiro(formData.get(`raia_${p.equipeId}`));
    if (bateria === "erro" || raia === "erro") redirect(`${volta}?erro=${encodeURIComponent("Use números inteiros em bateria e raia.")}`);
    entradas.push({ equipeId: p.equipeId, bateria, raia });
  }
  const erro = validarBaterias(entradas, torneio.raias);
  if (erro) redirect(`${volta}?erro=${encodeURIComponent(erro)}`);

  await prisma.$transaction(
    entradas.map((e) =>
      prisma.torneioEquipe.update({
        where: { torneioId_equipeId: { torneioId, equipeId: e.equipeId } },
        data: { bateria: e.bateria, raia: e.bateria === null ? null : e.raia },
      })
    )
  );
  atualizar([volta, `/classificacao/${eventoId}/${torneioId}`]);
  redirect(`${volta}?ok=${encodeURIComponent("Baterias salvas.")}`);
}
