"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { situacaoInscricao } from "@/modules/eventos/inscricoes";
import { bloqueioDoSorteio } from "@/modules/eventos/conferencia-sorteio";
import { emparelhar, chaveDoPar, maximoDeRodadas, type JogadorSuico } from "./suico";

async function carregar(eventoId: number, modalidadeId: number, torneioId: number) {
  await exigirCoordenadorDoEvento(eventoId);
  const torneio = await prisma.torneio.findFirst({
    where: { id: torneioId, modalidadeId, modalidade: { eventoId, formatoPlacar: "MENTE" }, sistemaDisputa: "SUICO" },
    include: {
      modalidade: { select: { evento: true } },
      participantes: { orderBy: { posicao: "asc" } },
      disputas: { include: { partida: true }, orderBy: [{ rodada: "asc" }, { numero: "asc" }] },
    },
  });
  if (!torneio) notFound();
  return torneio;
}

function rotas(eventoId: number, modalidadeId: number, torneioId: number) {
  const base = `/coordenador/eventos/${eventoId}/modalidades/${modalidadeId}/torneios/${torneioId}`;
  return { base, suico: `${base}/suico`, jogos: `${base}/jogos` };
}

function atualizar(eventoId: number, modalidadeId: number, torneioId: number) {
  const r = rotas(eventoId, modalidadeId, torneioId);
  revalidatePath(r.suico);
  revalidatePath(r.jogos);
  revalidatePath(`/classificacao/${eventoId}/${torneioId}`);
  revalidatePath(`/jogos/${eventoId}`);
}

// Antes de definir a ordem inicial: mesmas regras do sorteio (RN166, RN177, RN197).
async function podeDefinirOrdem(torneio: Awaited<ReturnType<typeof carregar>>, voltaErro: (m: string) => never) {
  if (situacaoInscricao(torneio.modalidade.evento).aberta) {
    voltaErro("A ordem inicial só pode ser definida depois do fim do prazo de inscrição do evento.");
  }
  const bloqueio = await bloqueioDoSorteio(torneio.modalidade.evento);
  if (bloqueio) voltaErro(bloqueio);
  if (torneio.disputas.length > 0) voltaErro("A primeira rodada já foi gerada; a ordem inicial não pode mais mudar.");
  if (torneio.participantes.length < 2) voltaErro("O torneio precisa de pelo menos 2 participantes.");
}

// RN277: o coordenador define a ordem inicial (lista própria do torneio).
export async function salvarOrdemSuico(eventoId: number, modalidadeId: number, torneioId: number, formData: FormData) {
  const torneio = await carregar(eventoId, modalidadeId, torneioId);
  const r = rotas(eventoId, modalidadeId, torneioId);
  const erro = (m: string): never => redirect(`${r.suico}?erro=${encodeURIComponent(m)}`);
  await podeDefinirOrdem(torneio, erro);

  const n = torneio.participantes.length;
  const ordens = torneio.participantes.map((p) => ({ equipeId: p.equipeId, ordem: Number(String(formData.get(`ordem_${p.equipeId}`) ?? "").trim()) }));
  if (ordens.some((o) => !Number.isInteger(o.ordem) || o.ordem < 1 || o.ordem > n)) {
    erro(`Use números inteiros de 1 a ${n}, um para cada participante.`);
  }
  if (new Set(ordens.map((o) => o.ordem)).size !== n) erro("Há números repetidos. Cada participante precisa de uma posição diferente.");

  await prisma.$transaction([
    ...ordens.map((o) =>
      prisma.torneioEquipe.update({ where: { torneioId_equipeId: { torneioId, equipeId: o.equipeId } }, data: { posicao: o.ordem } })
    ),
    prisma.torneio.update({ where: { id: torneioId }, data: { sorteioEm: new Date() } }),
  ]);
  atualizar(eventoId, modalidadeId, torneioId);
  redirect(`${r.suico}?ok=${encodeURIComponent("Ordem inicial salva.")}`);
}

// Atalho: ordem aleatória, que o coordenador ainda pode ajustar na tabela.
export async function sortearOrdemSuico(eventoId: number, modalidadeId: number, torneioId: number) {
  const torneio = await carregar(eventoId, modalidadeId, torneioId);
  const r = rotas(eventoId, modalidadeId, torneioId);
  const erro = (m: string): never => redirect(`${r.suico}?erro=${encodeURIComponent(m)}`);
  await podeDefinirOrdem(torneio, erro);

  const ids = torneio.participantes.map((p) => p.equipeId);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  await prisma.$transaction([
    ...ids.map((equipeId, i) =>
      prisma.torneioEquipe.update({ where: { torneioId_equipeId: { torneioId, equipeId } }, data: { posicao: i + 1 } })
    ),
    prisma.torneio.update({ where: { id: torneioId }, data: { sorteioEm: new Date() } }),
  ]);
  atualizar(eventoId, modalidadeId, torneioId);
  redirect(`${r.suico}?ok=${encodeURIComponent("Ordem sorteada. Ajuste à mão se quiser.")}`);
}

// RN276, RN278: gera a próxima rodada.
export async function gerarRodadaSuico(eventoId: number, modalidadeId: number, torneioId: number) {
  const torneio = await carregar(eventoId, modalidadeId, torneioId);
  const r = rotas(eventoId, modalidadeId, torneioId);
  const erro = (m: string): never => redirect(`${r.suico}?erro=${encodeURIComponent(m)}`);

  const total = torneio.rodadasSuico ?? 0;
  const n = torneio.participantes.length;
  if (total < 1) erro("Defina o número de rodadas na edição do torneio.");
  if (n < 2) erro("O torneio precisa de pelo menos 2 participantes.");
  if (total > maximoDeRodadas(n)) {
    erro(`Com ${n} participantes o máximo é ${maximoDeRodadas(n)} rodadas (ninguém repete adversário). Reduza o número de rodadas na edição do torneio.`);
  }
  if (!torneio.sorteioEm || torneio.participantes.some((p) => p.posicao === null)) {
    erro("Defina a ordem inicial dos participantes antes de gerar a primeira rodada.");
  }

  const atual = Math.max(0, ...torneio.disputas.map((d) => d.rodada ?? 0));
  if (atual >= total) erro(`O torneio já tem as ${total} rodadas previstas.`);
  const naRodada = torneio.disputas.filter((d) => d.rodada === atual);
  if (naRodada.some((d) => d.status !== "ENCERRADA" && d.status !== "WO")) {
    erro(`Registre todos os resultados da rodada ${atual} antes de gerar a próxima.`);
  }
  if (torneio.disputas.some((d) => d.revisar)) {
    erro("Há rodadas marcadas \"a revisar\" por causa de uma correção de resultado. Confira e marque como revisadas, ou apague essas rodadas, antes de gerar a próxima.");
  }

  // RN322: por equipes, o emparelhamento usa os pontos de confronto (vitória 4, empate 2, em meios-pontos),
  // e não os pontos de tabuleiro; o placar guardado na partida é o de tabuleiros.
  const porEquipes = torneio.tabuleiros != null;
  const ptsVit = porEquipes ? 4 : torneio.pontosVit;
  const ptsEmp = porEquipes ? 2 : torneio.pontosEmp;

  // Situação de cada participante até aqui (resultados e folgas).
  const jog = new Map<number, JogadorSuico>(
    torneio.participantes.map((p) => [p.equipeId, { id: p.equipeId, ordem: p.posicao!, pontos: 0, brancas: 0, pretas: 0, teveFolga: false }])
  );
  const jaJogaram = new Set<string>();
  const rodadas = [...new Set(torneio.disputas.map((d) => d.rodada ?? 0))];
  for (const rod of rodadas) {
    const jogos = torneio.disputas.filter((d) => d.rodada === rod && d.partida?.equipeAId != null && d.partida?.equipeBId != null);
    const jogaram = new Set<number>();
    for (const d of jogos) {
      const p = d.partida!;
      const a = jog.get(p.equipeAId!);
      const b = jog.get(p.equipeBId!);
      if (!a || !b) continue;
      jogaram.add(a.id);
      jogaram.add(b.id);
      a.brancas++;
      b.pretas++;
      jaJogaram.add(chaveDoPar(a.id, b.id));
      if (d.status === "ENCERRADA" || d.status === "WO") {
        const pa = p.placarA ?? 0;
        const pb = p.placarB ?? 0;
        if (pa > pb) a.pontos += ptsVit;
        else if (pb > pa) b.pontos += ptsVit;
        else {
          a.pontos += ptsEmp;
          b.pontos += ptsEmp;
        }
      }
    }
    // Quem não jogou numa rodada gerada ficou de folga: vale como vitória (1 ponto).
    for (const j of jog.values()) {
      if (!jogaram.has(j.id)) {
        j.teveFolga = true;
        j.pontos += ptsVit;
      }
    }
  }

  const resultado = emparelhar([...jog.values()], jaJogaram);
  if (!resultado) {
    erro("Não foi possível emparelhar a próxima rodada sem repetir adversários. Reduza o número de rodadas do torneio.");
  }
  const { confrontos, folga } = resultado!;

  const proximo = atual + 1;
  const numeroBase = Math.max(0, ...torneio.disputas.map((d) => d.numero ?? 0));
  await prisma.$transaction(
    confrontos.map((c, i) =>
      prisma.disputa.create({
        data: {
          torneioId,
          rodada: proximo,
          numero: numeroBase + i + 1,
          fase: `Rodada ${proximo}`,
          duracaoMin: torneio.duracaoJogoMin,
          partida: { create: { equipeAId: c.brancas, equipeBId: c.pretas } },
        },
      })
    )
  );
  atualizar(eventoId, modalidadeId, torneioId);
  const aviso = folga ? ` Folga na rodada ${proximo}: sorteada pela posição (${porEquipes ? "vale vitória no confronto e todos os tabuleiros" : "vale 1 ponto"}).` : "";
  redirect(`${r.suico}?ok=${encodeURIComponent(`Rodada ${proximo} gerada.${aviso}`)}`);
}

// RN278: a última rodada pode ser apagada enquanto nenhuma partida dela tem resultado.
export async function apagarUltimaRodadaSuico(eventoId: number, modalidadeId: number, torneioId: number) {
  const torneio = await carregar(eventoId, modalidadeId, torneioId);
  const r = rotas(eventoId, modalidadeId, torneioId);
  const erro = (m: string): never => redirect(`${r.suico}?erro=${encodeURIComponent(m)}`);

  const atual = Math.max(0, ...torneio.disputas.map((d) => d.rodada ?? 0));
  if (atual === 0) erro("Ainda não há rodadas.");
  const naRodada = torneio.disputas.filter((d) => d.rodada === atual);
  if (naRodada.some((d) => d.status !== "AGENDADA")) {
    erro(`A rodada ${atual} já tem partidas com resultado ou em andamento. Use \"Limpar resultado\" nelas antes de apagar a rodada.`);
  }
  await prisma.disputa.deleteMany({ where: { torneioId, rodada: atual } });
  // Sem a rodada, as marcações "a revisar" das posteriores deixam de existir.
  await prisma.disputa.updateMany({ where: { torneioId, revisar: true, rodada: { gt: atual - 1 } }, data: { revisar: false } });
  atualizar(eventoId, modalidadeId, torneioId);
  redirect(`${r.suico}?ok=${encodeURIComponent(`Rodada ${atual} apagada.`)}`);
}

// RN278: depois de conferir, o coordenador mantém as rodadas posteriores como estão.
export async function marcarRevisadasSuico(eventoId: number, modalidadeId: number, torneioId: number) {
  await carregar(eventoId, modalidadeId, torneioId);
  const r = rotas(eventoId, modalidadeId, torneioId);
  await prisma.disputa.updateMany({ where: { torneioId, revisar: true }, data: { revisar: false } });
  atualizar(eventoId, modalidadeId, torneioId);
  redirect(`${r.suico}?ok=${encodeURIComponent("Rodadas marcadas como revisadas.")}`);
}
