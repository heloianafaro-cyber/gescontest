"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { diasDoEvento, juntarDiaHora, lerDataHoraBahia } from "@/modules/agenda/conferir";

async function carregar(eventoId: number, modalidadeId: number, torneioId: number) {
  await exigirCoordenadorDoEvento(eventoId);
  const torneio = await prisma.torneio.findFirst({
    where: { id: torneioId, modalidadeId, modalidade: { eventoId, formatoPlacar: "MARCA" } },
    select: { id: true, modalidade: { select: { evento: { select: { dataInicio: true, dataFim: true, locais: { select: { id: true } } } } } } },
  });
  if (!torneio) notFound();
  return torneio;
}

function atualizar(eventoId: number, torneioId: number) {
  revalidatePath(`/jogos/${eventoId}`);
  revalidatePath(`/classificacao/${eventoId}/${torneioId}`);
  revalidatePath(`/agenda/${eventoId}`);
}

// RN284: horário (janela) do torneio de marca inteiro: dia, início, fim e local. Não agenda bateria por bateria.
export async function salvarJanela(eventoId: number, modalidadeId: number, torneioId: number, volta: string, formData: FormData) {
  const torneio = await carregar(eventoId, modalidadeId, torneioId);
  const erro = (m: string): never => redirect(`${volta}?erro=${encodeURIComponent(m)}`);
  const evento = torneio.modalidade.evento;

  const dia = formData.get("dia");
  const dias = diasDoEvento(evento.dataInicio, evento.dataFim);
  const ini = juntarDiaHora(dia, formData.get("horaInicio"), dias);
  const fim = juntarDiaHora(dia, formData.get("horaFim"), dias);
  if (ini === null || fim === null) erro("Escolha um dia do evento e informe a hora de início e a de fim.");
  const inicioMin = lerDataHoraBahia(ini);
  const fimMin = lerDataHoraBahia(fim);
  if (inicioMin === null || fimMin === null) erro("Informe horas válidas.");
  if ((fimMin as number) <= (inicioMin as number)) erro("O fim precisa ser depois do início.");

  const localTxt = String(formData.get("localId") ?? "");
  let localId: number | null = null;
  if (localTxt !== "") {
    localId = Number(localTxt);
    if (!evento.locais.some((l) => l.id === localId)) erro("Escolha um local do evento.");
  }

  await prisma.torneio.update({
    where: { id: torneioId },
    data: { janelaInicio: new Date((inicioMin as number) * 60000), janelaFim: new Date((fimMin as number) * 60000), janelaLocalId: localId },
  });
  atualizar(eventoId, torneioId);
  redirect(`${volta}?ok=${encodeURIComponent("Horário da prova salvo.")}`);
}

export async function limparJanela(eventoId: number, modalidadeId: number, torneioId: number, volta: string) {
  await carregar(eventoId, modalidadeId, torneioId);
  await prisma.torneio.update({ where: { id: torneioId }, data: { janelaInicio: null, janelaFim: null, janelaLocalId: null } });
  atualizar(eventoId, torneioId);
  redirect(`${volta}?ok=${encodeURIComponent("Horário da prova removido.")}`);
}
