"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { notificar } from "@/modules/eventos/notificar";
import { cancelarInscricaoAtleta } from "@/modules/equipes/regras-inscricao";
import { exigirPerfil } from "./sessao";

async function chefeLogado() {
  const sessao = await exigirPerfil("TECNICO");
  const id = Number(sessao.user.id);
  const u = await prisma.usuario.findUnique({ where: { id }, select: { delegacaoId: true, delegacao: { select: { nome: true } } } });
  return { id, delegacaoId: u?.delegacaoId ?? null, delegacaoNome: u?.delegacao?.nome ?? "" };
}

function voltar(campo: "ok" | "erro", texto: string): never {
  redirect(`/tecnico/atletas?${campo}=${encodeURIComponent(texto)}`);
}

// RN317: o chefe tira da própria delegação um atleta dela. As inscrições do atleta nas equipes e provas da delegação
// são canceladas pelas mesmas regras do cancelamento comum; se alguma não puder ser cancelada, nada mais é feito.
// A conta do atleta continua ativa.
export async function tirarAtletaDaDelegacao(formData: FormData) {
  const chefe = await chefeLogado();
  if (!chefe.delegacaoId) return voltar("erro", "Sua conta ainda não tem delegação.");
  const atletaId = z.coerce.number().int().positive().parse(formData.get("atletaId"));

  // Só atletas da própria delegação (RN107).
  const atleta = await prisma.usuario.findFirst({
    where: { id: atletaId, tipo: "ATLETA", delegacaoId: chefe.delegacaoId },
    select: { id: true, nome: true },
  });
  if (!atleta) return voltar("erro", "Atleta não encontrado na sua delegação.");

  const vinculos = await prisma.equipeAtleta.findMany({
    where: { atletaId, equipe: { delegacaoId: chefe.delegacaoId } },
    select: { equipeId: true },
  });
  for (const v of vinculos) {
    const r = await cancelarInscricaoAtleta({ atletaId, equipeId: v.equipeId, delegacaoDoChefe: chefe.delegacaoId });
    if (r.erro) return voltar("erro", `Não foi possível tirar ${atleta.nome}: ${r.erro}`);
  }

  await prisma.$transaction([
    prisma.usuario.update({ where: { id: atletaId }, data: { delegacaoId: null, removidoDeDelegacao: true } }),
    prisma.pedidoDelegacao.deleteMany({ where: { atletaId } }),
  ]);

  await notificar(
    [atletaId],
    `Você foi retirado da delegação ${chefe.delegacaoNome}. Para entrar em outra, peça em Minha delegação; o chefe dela precisa aprovar.`
  );
  revalidatePath("/tecnico/atletas");
  revalidatePath("/atleta/delegacao");
  return voltar("ok", `${atleta.nome} saiu da delegação.`);
}

// RN318: o chefe aprova ou recusa o pedido de entrada de um atleta que tinha sido tirado de outra delegação.
export async function decidirPedido(formData: FormData) {
  const chefe = await chefeLogado();
  if (!chefe.delegacaoId) return voltar("erro", "Sua conta ainda não tem delegação.");
  const pedidoId = z.coerce.number().int().positive().parse(formData.get("pedidoId"));
  const aprovar = formData.get("decisao") === "aprovar";

  const pedido = await prisma.pedidoDelegacao.findFirst({
    where: { id: pedidoId, delegacaoId: chefe.delegacaoId, status: "PENDENTE" },
    select: { id: true, atletaId: true, atleta: { select: { nome: true, delegacaoId: true } } },
  });
  if (!pedido) return voltar("erro", "Pedido não encontrado ou já decidido.");

  const agora = new Date();
  if (aprovar) {
    if (pedido.atleta.delegacaoId) {
      await prisma.pedidoDelegacao.delete({ where: { id: pedido.id } });
      return voltar("erro", "Este atleta já entrou em outra delegação. O pedido foi encerrado.");
    }
    await prisma.$transaction([
      prisma.usuario.update({
        where: { id: pedido.atletaId },
        data: { delegacaoId: chefe.delegacaoId, removidoDeDelegacao: false },
      }),
      prisma.pedidoDelegacao.update({
        where: { id: pedido.id },
        data: { status: "APROVADO", decididoEm: agora, decididoPorId: chefe.id },
      }),
      prisma.pedidoDelegacao.deleteMany({ where: { atletaId: pedido.atletaId, status: "PENDENTE" } }),
    ]);
  } else {
    await prisma.pedidoDelegacao.update({
      where: { id: pedido.id },
      data: { status: "RECUSADO", decididoEm: agora, decididoPorId: chefe.id },
    });
  }

  await notificar(
    [pedido.atletaId],
    aprovar
      ? `Seu pedido para entrar na delegação ${chefe.delegacaoNome} foi aprovado.`
      : `Seu pedido para entrar na delegação ${chefe.delegacaoNome} foi recusado.`
  );
  revalidatePath("/tecnico/atletas");
  revalidatePath("/atleta/delegacao");
  return voltar("ok", aprovar ? `${pedido.atleta.nome} entrou na delegação.` : `Pedido de ${pedido.atleta.nome} recusado.`);
}

// O atleta cancela o próprio pedido que ainda está aguardando.
export async function cancelarPedido(formData: FormData) {
  const sessao = await exigirPerfil("ATLETA");
  const pedidoId = z.coerce.number().int().positive().parse(formData.get("pedidoId"));
  await prisma.pedidoDelegacao.deleteMany({ where: { id: pedidoId, atletaId: Number(sessao.user.id), status: "PENDENTE" } });
  revalidatePath("/atleta/delegacao");
  revalidatePath("/tecnico/atletas");
}
