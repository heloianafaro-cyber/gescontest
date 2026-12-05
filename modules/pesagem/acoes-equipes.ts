"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { notificar } from "@/modules/eventos/notificar";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import type { EstadoForm } from "@/modules/eventos/acoes";
import { ajustarCategoria, categoriasDoJson, pesoEfetivo } from "@/modules/torneios/judo-equipes";
import { atletasComDireito } from "./tolerancia-db";

// RN313-RN314: pesagem oficial de um atleta de equipe de luta (judô por equipes).
export async function registrarPesagemEquipe(
  equipeId: number,
  atletaId: number,
  _anterior: EstadoForm,
  formData: FormData
): Promise<EstadoForm> {
  await exigirPerfil("STAFF");

  const equipe = await prisma.equipe.findUnique({
    where: { id: equipeId },
    select: {
      nome: true,
      naipe: true,
      delegacaoId: true,
      modalidade: {
        select: {
          nome: true,
          tipo: true,
          formatoPlacar: true,
          maeId: true,
          eventoId: true,
          torneios: { select: { naipe: true, categoriasEquipe: true, toleranciaPesoKg: true } },
        },
      },
      atletas: { select: { atletaId: true, tabuleiro: true, atleta: { select: { nome: true } } } },
    },
  });
  if (!equipe || equipe.modalidade.tipo !== "COLETIVA" || equipe.modalidade.formatoPlacar !== "LUTA") {
    return { erro: "Equipe de luta não encontrada." };
  }
  const alvo = equipe.atletas.find((a) => a.atletaId === atletaId);
  if (!alvo) return { erro: "Atleta não encontrado nesta equipe." };

  const torneio = equipe.modalidade.torneios.find(
    (t) => (!t.naipe || t.naipe === equipe.naipe) && categoriasDoJson(t.categoriasEquipe).length > 0
  );
  if (!torneio) return { erro: "O coordenador ainda não definiu as categorias do confronto por equipes." };
  const categorias = categoriasDoJson(torneio.categoriasEquipe);

  const texto = String(formData.get("peso") ?? "").trim().replace(",", ".");
  const peso = Number(texto);
  if (!texto || !Number.isFinite(peso) || peso < 20 || peso > 250) return { erro: "Informe o peso oficial (kg)." };

  // RN313: tolerância só para quem pesou no individual do mesmo evento e se o coordenador definiu um valor.
  const direito = (await atletasComDireito(equipe.modalidade.eventoId, equipe.modalidade.maeId, [atletaId])).has(atletaId);
  const tolerancia = direito && torneio.toleranciaPesoKg != null ? Number(torneio.toleranciaPesoKg) : 0;

  // RN314: sobe (ou desce) para a categoria vizinha que comporta o peso, se estiver livre.
  const ocupadas = new Set(equipe.atletas.filter((a) => a.atletaId !== atletaId && a.tabuleiro !== null).map((a) => a.tabuleiro as number));
  const r = ajustarCategoria(categorias, alvo.tabuleiro, pesoEfetivo(peso, tolerancia), ocupadas);

  await prisma.equipeAtleta.update({
    where: { atletaId_equipeId: { atletaId, equipeId } },
    data: { pesoKg: peso, pesoConfirmado: true, toleranciaKg: tolerancia > 0 ? tolerancia : null, tabuleiro: r.categoria },
  });

  const nome = alvo.atleta.nome;
  const pesoTxt = `${String(peso).replace(".", ",")} kg${tolerancia > 0 ? ` (tolerância de ${String(tolerancia).replace(".", ",")} kg)` : ""}`;
  const de = alvo.tabuleiro !== null ? categorias[alvo.tabuleiro - 1].nome : "";
  let aviso: string | null = null;
  if (r.situacao === "SUBIU" || r.situacao === "DESCEU") {
    aviso = `Pesagem: ${nome} pesou ${pesoTxt} e passou da categoria ${de} para ${categorias[(r.categoria as number) - 1].nome} na equipe ${equipe.nome}.`;
  } else if (r.situacao === "SEM_CATEGORIA") {
    const destino = r.destino !== null ? `A categoria ${categorias[r.destino - 1].nome} já tem outro lutador.` : "Nenhuma categoria comporta o peso.";
    aviso = `Pesagem: ${nome} pesou ${pesoTxt} e não cabe na categoria ${de} da equipe ${equipe.nome}. ${destino} O atleta ficou sem escalação: reescale a equipe.`;
  }
  if (aviso) {
    const chefes = await prisma.usuario.findMany({ where: { tipo: "TECNICO", delegacaoId: equipe.delegacaoId }, select: { id: true } });
    await notificar([atletaId, ...chefes.map((c) => c.id)], aviso);
  }

  revalidatePath(`/staff/pesagem/${equipe.modalidade.eventoId}/equipes`);
  return { erro: "", valores: { ok: "salvo", msg: aviso ?? "Pesagem registrada." } };
}
