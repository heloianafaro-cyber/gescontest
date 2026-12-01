"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import type { EstadoForm } from "@/modules/eventos/acoes";
import { aplicarAcao } from "./avanco";
import { marcarResultadoEm } from "@/modules/recursos/resultado-em";
import { categoriaDoFormato, dadosDaCategoria } from "@/modules/torneios/categorias";

function textos(formData: FormData) {
  return Object.fromEntries(formData) as Record<string, string>;
}

// RN278: corrigir o resultado de uma rodada do suíço marca as rodadas seguintes como "a revisar".
async function marcarRevisarSuico(jogo: { torneioId: number; rodada: number | null; status: string; torneio: { sistemaDisputa: string } }) {
  if (jogo.torneio.sistemaDisputa !== "SUICO" || jogo.rodada === null) return;
  if (jogo.status !== "ENCERRADA" && jogo.status !== "WO") return; // primeira vez que o resultado é lançado: não é correção
  await prisma.disputa.updateMany({ where: { torneioId: jogo.torneioId, rodada: { gt: jogo.rodada } }, data: { revisar: true } });
}

async function jogoDoEvento(eventoId: number, disputaId: number) {
  return prisma.disputa.findFirst({
    where: { id: disputaId, torneio: { modalidade: { eventoId } } },
    select: { id: true, torneioId: true, status: true, rodada: true, torneio: { select: { modalidadeId: true, sistemaDisputa: true, modalidade: { select: { formatoPlacar: true, tipoJogo: true } } } } },
  });
}

// Coordenador: registra, corrige e anula (RN181, RN184).
export async function registrarComoCoordenador(
  eventoId: number,
  disputaId: number,
  _anterior: EstadoForm,
  formData: FormData
): Promise<EstadoForm> {
  await exigirCoordenadorDoEvento(eventoId);
  const jogo = await jogoDoEvento(eventoId, disputaId);
  if (!jogo) return { erro: "Jogo não encontrado neste evento." };

  const r = await aplicarAcao(disputaId, "COORDENADOR", formData);
  if (r.erro) return { erro: r.erro, valores: textos(formData) };
  await marcarResultadoEm(disputaId); // RN234: base do prazo de recurso
  await marcarRevisarSuico(jogo);

  const base = `/coordenador/eventos/${eventoId}/modalidades/${jogo.torneio.modalidadeId}/torneios/${jogo.torneioId}`;
  const volta = jogo.torneio.sistemaDisputa === "SUICO" ? `${base}/suico` : `${base}/jogos`;
  revalidatePath(volta);
  revalidatePath(`/staff/jogos/${eventoId}`);
  redirect(volta);
}

// Staff: registra e corrige enquanto nenhum jogo seguinte começou (RN184).
export async function registrarComoStaff(
  eventoId: number,
  disputaId: number,
  _anterior: EstadoForm,
  formData: FormData
): Promise<EstadoForm> {
  await exigirPerfil("STAFF");
  const jogo = await jogoDoEvento(eventoId, disputaId);
  if (!jogo) return { erro: "Jogo não encontrado neste evento." };

  const r = await aplicarAcao(disputaId, "STAFF", formData);
  if (r.erro) return { erro: r.erro, valores: textos(formData) };
  await marcarResultadoEm(disputaId); // RN234: base do prazo de recurso
  await marcarRevisarSuico(jogo);

  revalidatePath(`/staff/jogos/${eventoId}`);
  revalidatePath(`/coordenador/eventos/${eventoId}/modalidades/${jogo.torneio.modalidadeId}/torneios/${jogo.torneioId}/jogos`);
  // Volta para a lista da mesma categoria (jogos, combates, esportes da mente...).
  const slug = dadosDaCategoria(categoriaDoFormato(jogo.torneio.modalidade.formatoPlacar, jogo.torneio.modalidade.tipoJogo)).slug;
  redirect(`/staff/jogos/${eventoId}?categoria=${slug}`);
}
