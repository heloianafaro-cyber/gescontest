import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { resumoResultado } from "@/modules/torneios/exibicao";
import { apagarUltimaRodadaSuico, gerarRodadaSuico, marcarRevisadasSuico, salvarOrdemSuico, sortearOrdemSuico } from "@/modules/torneios/acoes-suico";
import { BotaoConfirmar } from "@/components/botao-confirmar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VoltarEvento } from "@/components/voltar-evento";

export const instant = false;

// RN276-RN278: sistema suíço. Ordem inicial, rodadas, resultados e folgas.
export default async function Suico({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; modalidadeId: string; torneioId: string }>;
  searchParams: Promise<{ erro?: string; ok?: string }>;
}) {
  const p = await params;
  const q = await searchParams;
  const eventoId = Number(p.id);
  const modalidadeId = Number(p.modalidadeId);
  const torneioId = Number(p.torneioId);
  if (![eventoId, modalidadeId, torneioId].every(Number.isInteger)) notFound();
  await exigirCoordenadorDoEvento(eventoId);

  const torneio = await prisma.torneio.findFirst({
    where: { id: torneioId, modalidadeId, modalidade: { eventoId, formatoPlacar: "MENTE" }, sistemaDisputa: "SUICO" },
    include: {
      participantes: { orderBy: [{ posicao: "asc" }, { equipeId: "asc" }], include: { equipe: { select: { nome: true } } } },
      disputas: {
        orderBy: [{ rodada: "asc" }, { numero: "asc" }],
        include: { partida: { include: { equipeA: { select: { nome: true } }, equipeB: { select: { nome: true } } } } },
      },
    },
  });
  if (!torneio) notFound();

  const voltar = `/coordenador/eventos/${eventoId}/modalidades/${modalidadeId}/torneios`;
  const base = `${voltar}/${torneioId}`;
  const nomes = new Map(torneio.participantes.map((x) => [x.equipeId, x.equipe.nome]));
  const total = torneio.rodadasSuico ?? 0;
  const rodadas = [...new Set(torneio.disputas.map((d) => d.rodada ?? 0))].sort((a, b) => a - b);
  const atual = rodadas.length > 0 ? rodadas[rodadas.length - 1] : 0;
  const ordemTravada = torneio.disputas.length > 0;
  const haRevisar = torneio.disputas.some((d) => d.revisar);
  const resultadoPendente = torneio.disputas.some((d) => d.rodada === atual && d.status !== "ENCERRADA" && d.status !== "WO");
  const concluido = atual >= total && total > 0;

  return (
    <main className="space-y-6 p-8">
      <VoltarEvento eventoId={eventoId} />
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Sistema suíço: {torneio.nome}</h1>
        <p className="text-sm text-muted-foreground">
          {total > 0 ? `${total} rodadas previstas` : "Número de rodadas não definido (edite o torneio)"} · {torneio.participantes.length} participantes
        </p>
        <div className="flex gap-4 text-sm">
          <Link href={`${base}/classificacao`} className="underline">Classificação</Link>
          <Link href={`${base}/participantes`} className="underline">Participantes</Link>
          <Link href={voltar} className="underline">Voltar aos torneios</Link>
        </div>
      </div>

      {q.erro && <p className="max-w-xl rounded-md border border-red-400 bg-red-50 p-3 text-sm text-red-700">{q.erro}</p>}
      {q.ok && <p className="max-w-xl rounded-md border border-green-500 bg-green-50 p-3 text-sm text-green-800">{q.ok}</p>}

      <section className="max-w-xl space-y-2">
        <h2 className="font-medium">Ordem inicial</h2>
        <p className="text-xs text-muted-foreground">
          Lista própria do torneio (por rating, nível ou a ordem que você escolher). Vale para o emparelhamento da 1ª rodada e para desempates.
          {ordemTravada ? " A 1ª rodada já foi gerada: a ordem não muda mais." : ""}
        </p>
        {!ordemTravada && (
          <form action={sortearOrdemSuico.bind(null, eventoId, modalidadeId, torneioId)}>
            <Button type="submit" variant="outline" size="sm">Sortear a ordem</Button>
          </form>
        )}
        <form action={salvarOrdemSuico.bind(null, eventoId, modalidadeId, torneioId)} className="space-y-2">
          <ul className="space-y-1">
            {torneio.participantes.map((x, i) => (
              <li key={x.equipeId} className="flex items-center gap-3 rounded-lg border p-2 text-sm">
                {ordemTravada ? (
                  <span className="w-10 text-muted-foreground">{x.posicao ?? "—"}º</span>
                ) : (
                  <Input
                    name={`ordem_${x.equipeId}`}
                    type="number"
                    min={1}
                    max={torneio.participantes.length}
                    defaultValue={x.posicao ?? i + 1}
                    className="h-8 w-20"
                    aria-label={`Posição de ${x.equipe.nome}`}
                  />
                )}
                <span>{x.equipe.nome}</span>
              </li>
            ))}
          </ul>
          {!ordemTravada && <Button type="submit" size="sm">Salvar ordem</Button>}
        </form>
      </section>

      <section className="max-w-2xl space-y-3">
        <h2 className="font-medium">Rodadas</h2>
        {haRevisar && (
          <div className="space-y-2 rounded-md border border-amber-400 bg-amber-50 p-3 text-sm">
            <p>
              Um resultado de rodada anterior foi corrigido. As rodadas marcadas &quot;a revisar&quot; podem ter emparelhamentos que já não valem.
              Confira: se estiverem certas, marque como revisadas; se não, apague a última rodada (depois de limpar os resultados dela) e gere de novo.
            </p>
            <form action={marcarRevisadasSuico.bind(null, eventoId, modalidadeId, torneioId)}>
              <Button type="submit" size="sm" variant="outline">Marcar como revisadas</Button>
            </form>
          </div>
        )}

        {rodadas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma rodada gerada ainda.</p>}

        {rodadas.map((rod) => {
          const jogos = torneio.disputas.filter((d) => d.rodada === rod);
          const jogaram = new Set(jogos.flatMap((d) => [d.partida?.equipeAId, d.partida?.equipeBId].filter((v): v is number => v != null)));
          const folgas = torneio.participantes.filter((x) => !jogaram.has(x.equipeId));
          const revisar = jogos.some((d) => d.revisar);
          return (
            <div key={rod} className="space-y-1">
              <h3 className="text-sm font-semibold">
                Rodada {rod}
                {revisar && <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs font-normal text-amber-800">a revisar</span>}
              </h3>
              <ul className="space-y-1">
                {jogos.map((d) => {
                  const pa = d.partida;
                  const resumo = resumoResultado(torneio.tabuleiros != null ? "MENTE_EQUIPES" : "MENTE", d.status, pa, pa?.equipeA?.nome, pa?.equipeB?.nome);
                  return (
                    <li key={d.id} className="flex items-center justify-between rounded-lg border p-2 text-sm">
                      <div>
                        <span className="mr-2 text-xs text-muted-foreground">{torneio.tabuleiros != null ? "Confronto" : "Mesa"} {d.numero}</span>
                        {pa?.equipeA?.nome} {torneio.tabuleiros == null && <span className="text-xs text-muted-foreground">(brancas)</span>}
                        <span className="text-muted-foreground"> x </span>
                        {pa?.equipeB?.nome} {torneio.tabuleiros == null && <span className="text-xs text-muted-foreground">(pretas)</span>}
                        {resumo && <span className="ml-2 font-medium">{resumo}</span>}
                      </div>
                      <Link href={`${base}/jogos/${d.id}`} className="text-xs underline">
                        {d.status === "ENCERRADA" || d.status === "WO" ? "Corrigir" : "Registrar"}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {folgas.map((x) => (
                <p key={x.equipeId} className="text-sm text-muted-foreground">
                  Folga: {nomes.get(x.equipeId)} ({torneio.tabuleiros != null ? "vale vitória no confronto e todos os tabuleiros" : "vale 1 ponto"})
                </p>
              ))}
            </div>
          );
        })}

        <div className="flex flex-wrap gap-3 pt-2">
          {!concluido && (
            <form action={gerarRodadaSuico.bind(null, eventoId, modalidadeId, torneioId)}>
              <Button type="submit" disabled={total < 1 || (atual > 0 && resultadoPendente)}>
                {atual === 0 ? "Gerar 1ª rodada" : `Gerar rodada ${atual + 1}`}
              </Button>
            </form>
          )}
          {atual > 0 && resultadoPendente && !concluido && (
            <p className="self-center text-xs text-muted-foreground">Registre todos os resultados da rodada {atual} para liberar a próxima.</p>
          )}
          {concluido && !resultadoPendente && <p className="self-center text-sm">Todas as {total} rodadas foram jogadas. Veja a classificação.</p>}
          {atual > 0 && (
            <form action={apagarUltimaRodadaSuico.bind(null, eventoId, modalidadeId, torneioId)}>
              <BotaoConfirmar mensagem={`Apagar a rodada ${atual}? Só é possível se nenhuma partida dela tem resultado.`}>
                Apagar a rodada {atual}
              </BotaoConfirmar>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
