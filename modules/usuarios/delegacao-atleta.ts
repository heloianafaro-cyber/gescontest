"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { notificar } from "@/modules/eventos/notificar";
import { exigirPerfil } from "./sessao";

export type EstadoDelegacaoAtleta = { erro: string; ok?: boolean; pedido?: boolean };

// RN147: o atleta escolhe (ou troca) a própria delegação.
// Ao trocar, ele sai das equipes da delegação antiga.
export async function escolherDelegacao(
  _anterior: EstadoDelegacaoAtleta,
  formData: FormData
): Promise<EstadoDelegacaoAtleta> {
  const sessao = await exigirPerfil("ATLETA");

  const resultado = z.coerce.number().int().positive().safeParse(formData.get("delegacaoId"));
  if (!resultado.success) return { erro: "Escolha a sua delegação." };
  const delegacaoId = resultado.data;

  const delegacao = await prisma.delegacao.findUnique({ where: { id: delegacaoId } });
  if (!delegacao) return { erro: "Delegação não encontrada." };
  if (!delegacao.eventoId) return { erro: "Esta delegação ainda não está ligada a um evento. Fale com o coordenador." };

  const atletaId = Number(sessao.user.id);

  // RN318: o atleta que foi tirado de uma delegação por um chefe não entra direto: faz um pedido e o chefe da
  // delegação escolhida aprova ou recusa.
  const eu = await prisma.usuario.findUnique({ where: { id: atletaId }, select: { nome: true, removidoDeDelegacao: true } });
  if (eu?.removidoDeDelegacao) {
    const pendente = await prisma.pedidoDelegacao.findFirst({ where: { atletaId, status: "PENDENTE" }, select: { id: true } });
    if (pendente) return { erro: "Você já tem um pedido aguardando aprovação. Cancele-o antes de pedir outra delegação." };
    await prisma.pedidoDelegacao.create({ data: { atletaId, delegacaoId } });
    const chefes = await prisma.usuario.findMany({
      where: { tipo: "TECNICO", delegacaoId, ativo: true },
      select: { id: true },
    });
    await notificar(chefes.map((c) => c.id), `${eu.nome} pediu para entrar na delegação ${delegacao.nome}. Veja em Atletas.`);
    revalidatePath("/atleta/delegacao");
    revalidatePath("/tecnico/atletas");
    return { erro: "", ok: true, pedido: true };
  }

  await prisma.$transaction([
    prisma.usuario.update({ where: { id: atletaId }, data: { delegacaoId } }),
    prisma.equipeAtleta.deleteMany({
      where: { atletaId, equipe: { delegacaoId: { not: delegacaoId } } },
    }),
  ]);

  revalidatePath("/atleta");
  revalidatePath("/atleta/delegacao");
  return { erro: "", ok: true };
}