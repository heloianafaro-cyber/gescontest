import { prisma } from "@/lib/prisma";
import { tabelasDoTorneio } from "@/modules/torneios/classificacao-db";
import { formatarMarca, podioDeMarcas } from "@/modules/torneios/marcas";
import { calcularPodio, type ResultadoPodio } from "./podio";

export type PodioDoTorneio = ResultadoPodio & { nomes: Map<number, string>; marcas?: Map<number, string> };

// RN218 e RN262: pódio de um torneio, só com nomes de equipes. Prova de marca usa as marcas lançadas.
export async function podioDoTorneio(torneioId: number): Promise<PodioDoTorneio | null> {
  const m = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: {
      modalidade: { select: { formatoPlacar: true, marcaMenorMelhor: true } },
      participantes: { select: { equipeId: true, marca: true, semMarca: true, equipe: { select: { nome: true } } } },
    },
  });
  if (!m) return null;

  if (m.modalidade.formatoPlacar === "MARCA") {
    const menorMelhor = m.modalidade.marcaMenorMelhor ?? false;
    const r = podioDeMarcas(m.participantes, menorMelhor);
    return {
      ...r,
      nomes: new Map(m.participantes.map((p) => [p.equipeId, p.equipe.nome])),
      marcas: new Map(m.participantes.filter((p) => p.marca !== null).map((p) => [p.equipeId, formatarMarca(p.marca as number, menorMelhor)])),
    };
  }

  const dados = await tabelasDoTorneio(prisma, torneioId);
  if (!dados) return null;
  const t = dados.torneio;
  const r = calcularPodio({
    sistema: t.sistemaDisputa,
    terceiroLugar: t.terceiroLugar,
    tabela:
      (t.sistemaDisputa === "RODIZIO" || (t.sistemaDisputa === "SUICO" && dados.tabelas[0]?.completa)) && dados.tabelas[0]
        ? dados.tabelas[0].linhas
        : null,
    jogos: t.disputas
      .filter((d) => d.partida)
      .map((d) => ({
        id: d.id,
        fase: d.fase,
        status: d.status,
        serie: d.serie,
        a: d.partida!.equipeAId,
        b: d.partida!.equipeBId,
        placarA: d.partida!.placarA,
        placarB: d.partida!.placarB,
        penaltisA: d.partida!.penaltisA,
        penaltisB: d.partida!.penaltisB,
        vencedorId: d.partida!.vencedorId,
        woEquipeId: d.partida!.woEquipeId,
      })),
  });
  return { ...r, nomes: dados.nomes };
}
