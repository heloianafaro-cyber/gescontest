"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import type { EstadoForm } from "@/modules/eventos/acoes";

// RN299: cada delegação pertence a um único evento; o nome é único dentro do evento.
const nomeSchema = z.string().trim().min(2, "Informe o nome da delegação (mínimo 2 letras).").max(80, "Nome muito longo.");

function atualizar(eventoId: number) {
  revalidatePath(`/coordenador/eventos/${eventoId}/delegacoes`);
  revalidatePath("/coordenador/delegacoes");
  revalidatePath("/coordenador/contas");
}

async function nomeJaExiste(eventoId: number, nome: string, ignorarId?: number) {
  const outras = await prisma.delegacao.findMany({ where: { eventoId }, select: { id: true, nome: true } });
  const alvo = nome.toLocaleLowerCase("pt-BR");
  return outras.some((d) => d.id !== ignorarId && d.nome.trim().toLocaleLowerCase("pt-BR") === alvo);
}

export async function criarDelegacao(eventoId: number, _anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  await exigirCoordenadorDoEvento(eventoId);
  const sessao = await exigirPerfil("PROF");
  const r = nomeSchema.safeParse(formData.get("nome"));
  if (!r.success) return { erro: r.error.issues[0].message };
  if (await nomeJaExiste(eventoId, r.data)) return { erro: "Já existe uma delegação com esse nome neste evento." };
  await prisma.delegacao.create({ data: { nome: r.data, eventoId, profId: Number(sessao.user.id) } });
  atualizar(eventoId);
  return { erro: "" };
}

export async function renomearDelegacao(eventoId: number, formData: FormData) {
  await exigirCoordenadorDoEvento(eventoId);
  const id = z.coerce.number().int().positive().parse(formData.get("delegacaoId"));
  const r = nomeSchema.safeParse(formData.get("nome"));
  if (!r.success) return;
  const d = await prisma.delegacao.findFirst({ where: { id, eventoId }, select: { id: true } });
  if (!d || (await nomeJaExiste(eventoId, r.data, id))) return;
  await prisma.delegacao.update({ where: { id }, data: { nome: r.data } });
  atualizar(eventoId);
}

// Apaga a delegação com as equipes e auxiliares dela; atletas e chefe ficam sem delegação.
export async function excluirDelegacao(eventoId: number, formData: FormData) {
  await exigirCoordenadorDoEvento(eventoId);
  const id = z.coerce.number().int().positive().parse(formData.get("delegacaoId"));
  const d = await prisma.delegacao.findFirst({ where: { id, eventoId }, select: { id: true } });
  if (!d) return;
  await prisma.delegacao.delete({ where: { id } });
  atualizar(eventoId);
}

// Migração: delegações criadas antes da regra RN299 (sem evento) são ligadas a um evento do coordenador.
export async function vincularDelegacaoAoEvento(formData: FormData) {
  const sessao = await exigirPerfil("PROF");
  const delegacaoId = z.coerce.number().int().positive().parse(formData.get("delegacaoId"));
  const eventoId = z.coerce.number().int().positive().parse(formData.get("eventoId"));
  await exigirCoordenadorDoEvento(eventoId);
  const d = await prisma.delegacao.findFirst({ where: { id: delegacaoId, eventoId: null }, select: { id: true, nome: true } });
  if (!d) return;
  if (await nomeJaExiste(eventoId, d.nome)) return;
  await prisma.delegacao.update({ where: { id: delegacaoId }, data: { eventoId, profId: Number(sessao.user.id) } });
  atualizar(eventoId);
}
