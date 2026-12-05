import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CATEGORIAS, categoriaDoFormato } from "@/modules/torneios/categorias";

export const instant = false;

const SISTEMAS: Record<string, string> = {
  RODIZIO: "Rodízio",
  SUICO: "Suíço",
  ELIMINATORIO: "Eliminatória",
  MISTO: "Grupos e mata-mata",
  PLAYOFF: "Play-off",
  PLAY_OFF: "Play-off",
  CLASSIFICACAO: "Por marca",
};

// Índice público: escolha o torneio para ver classificação e chave.
export default async function ClassificacaoDoEvento({ params }: { params: Promise<{ eventoId: string }> }) {
  const eventoId = Number((await params).eventoId);
  if (!Number.isInteger(eventoId)) notFound();

  const evento = await prisma.evento.findUnique({
    where: { id: eventoId },
    select: {
      nome: true,
      modalidades: {
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          formatoPlacar: true,
          tipoJogo: true,
          mae: { select: { nome: true } },
          torneios: {
            orderBy: { nome: "asc" },
            where: { OR: [{ disputas: { some: { partida: { isNot: null } } } }, { modalidade: { formatoPlacar: "MARCA" } }] },
            select: { id: true, nome: true, sistemaDisputa: true },
          },
        },
      },
    },
  });
  if (!evento) notFound();

  const modalidades = evento.modalidades
    .filter((m) => m.torneios.length > 0)
    .map((m) => ({ ...m, rotulo: m.mae ? `${m.mae.nome} — ${m.nome}` : m.nome }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6 sm:p-8">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold">Classificação e chaves — {evento.nome}</h1>
        <div className="flex gap-4 text-sm">
          <Link href="/" className="underline">Início</Link>
          <Link href={`/jogos/${eventoId}`} className="underline">Competições e resultados</Link>
          <Link href={`/podio/${eventoId}`} className="underline">Pódio</Link>
          <Link href={`/medalhas/${eventoId}`} className="underline">Quadro de medalhas</Link>
        </div>
      </header>

      {modalidades.length === 0 && <p className="text-sm">Os torneios deste evento ainda não foram divulgados.</p>}

      {CATEGORIAS.map((c) => {
        const doGrupo = modalidades.filter((m) => categoriaDoFormato(m.formatoPlacar, m.tipoJogo) === c.valor);
        if (doGrupo.length === 0) return null;
        return (
          <div key={c.valor} className="space-y-3">
            {modalidades.some((m) => categoriaDoFormato(m.formatoPlacar, m.tipoJogo) !== c.valor) && (
              <h2 className="text-lg font-semibold">{c.rotulo}</h2>
            )}
            {doGrupo.map((m) => (
              <section key={m.id} className="space-y-1">
                <h3 className="border-b font-semibold">{m.rotulo}</h3>
                <ul className="space-y-1 text-sm">
                  {m.torneios.map((t) => (
                    <li key={t.id}>
                      <Link href={`/classificacao/${eventoId}/${t.id}`} className="underline">{t.nome}</Link>
                      <span className="text-muted-foreground"> · {SISTEMAS[t.sistemaDisputa] ?? t.sistemaDisputa}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        );
      })}
    </main>
  );
}
