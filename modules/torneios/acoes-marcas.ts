"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { interpretarMarca } from "./marcas";

// RN259: o Staff e o coordenador do evento lançam as marcas; o sistema ordena e define o pódio.
export async function salvarMarcas(eventoId: number, torneioId: number, volta: string, formData: FormData) {
  const sessao = await exigirPerfil("PROF", "STAFF");
  if ((sessao.user.tipo as string) === "PROF") await exigirCoordenadorDoEvento(eventoId);

  const torneio = await prisma.torneio.findFirst({
    where: { id: torneioId, modalidade: { eventoId, formatoPlacar: "MARCA" } },
    select: {
      modalidade: { select: { marcaMenorMelhor: true } },
      participantes: { select: { equipeId: true, equipe: { select: { nome: true } } } },
    },
  });
  if (!torneio) notFound();
  const menorMelhor = torneio.modalidade.marcaMenorMelhor ?? false;

  const dados: { equipeId: number; marca: number | null; semMarca: boolean }[] = [];
  for (const p of torneio.participantes) {
    const sem = formData.get(`sem_${p.equipeId}`) === "on";
    const texto = String(formData.get(`marca_${p.equipeId}`) ?? "").trim();
    if (sem) {
      dados.push({ equipeId: p.equipeId, marca: null, semMarca: true });
    } else if (texto === "") {
      dados.push({ equipeId: p.equipeId, marca: null, semMarca: false });
    } else {
      const r = interpretarMarca(texto, menorMelhor);
      if ("erro" in r) redirect(`${volta}?erro=${encodeURIComponent(`${p.equipe.nome}: ${r.erro}`)}`);
      dados.push({ equipeId: p.equipeId, marca: r.valor, semMarca: false });
    }
  }

  await prisma.$transaction(
    dados.map((d) =>
      prisma.torneioEquipe.update({
        where: { torneioId_equipeId: { torneioId, equipeId: d.equipeId } },
        data: { marca: d.marca, semMarca: d.semMarca },
      })
    )
  );

  for (const rota of [`/podio/${eventoId}`, `/medalhas/${eventoId}`, `/classificacao/${eventoId}`, `/classificacao/${eventoId}/${torneioId}`]) {
    revalidatePath(rota);
  }
  redirect(`${volta}?ok=1`);
}
