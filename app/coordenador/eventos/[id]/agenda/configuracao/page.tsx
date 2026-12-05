import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { salvarConfigAgenda } from "@/modules/agenda/acoes-config";
import { Button } from "@/components/ui/button";
import { VoltarEvento } from "@/components/voltar-evento";

export const instant = false;

export default async function ConfiguracaoDoAgendamento({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; erro?: string }>;
}) {
  const eventoId = Number((await params).id);
  if (!Number.isInteger(eventoId)) notFound();
  const aviso = await searchParams;
  const { evento } = await exigirCoordenadorDoEvento(eventoId);

  const [modalidades, locais, periodos] = await Promise.all([
    prisma.modalidade.findMany({
      where: { eventoId },
      select: {
        id: true,
        nome: true,
        descansoEquipeMin: true,
        mae: { select: { nome: true } },
        locais: { select: { localId: true } },
        periodos: { select: { periodoId: true } },
      },
    }),
    prisma.local.findMany({ where: { eventoId }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    prisma.periodoJogos.findMany({ where: { eventoId }, orderBy: { horaInicio: "asc" }, select: { id: true, nome: true, horaInicio: true, horaFim: true } }),
  ]);

  const rotulo = (m: (typeof modalidades)[number]) => (m.mae ? `${m.mae.nome} — ${m.nome}` : m.nome);
  const ordenadas = [...modalidades].sort((a, b) => rotulo(a).localeCompare(rotulo(b), "pt-BR"));

  return (
    <main className="space-y-6 p-8">
      <VoltarEvento eventoId={eventoId} />
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Configuração por modalidade — {evento.nome}</h1>
        <Link href={`/coordenador/eventos/${eventoId}/agenda`} className="text-sm underline">Voltar ao Agendamento</Link>
      </div>

      {aviso.ok && <p className="text-sm text-green-700">{aviso.ok}</p>}
      {aviso.erro && <p className="text-sm text-red-600">{aviso.erro}</p>}

      {modalidades.length === 0 ? (
        <p className="text-sm">Este evento ainda não tem modalidades.</p>
      ) : (
        <form action={salvarConfigAgenda.bind(null, eventoId)} className="space-y-4">
          <p className="max-w-3xl text-xs text-muted-foreground">
            <strong>Descanso:</strong> tempo mínimo, em minutos, entre o fim de um jogo e o início do próximo da mesma
            equipe. Use 0 nas modalidades que não precisam (como natação e xadrez).{" "}
            <strong>Locais:</strong> marque onde cada modalidade pode ser disputada. Modalidade sem nenhum local marcado
            não é agendada. <strong>Períodos:</strong> marque em quais períodos do dia (turnos) cada modalidade pode ser
            agendada; com todos marcados, a modalidade usa qualquer período. Pelo menos um deve ficar marcado.
          </p>

          {locais.length === 0 && (
            <p className="text-sm">
              Este evento ainda não tem locais.{" "}
              <Link href={`/coordenador/eventos/${eventoId}/locais`} className="underline">Cadastrar locais</Link>
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="border-collapse text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="py-1 pr-4">Modalidade</th>
                  <th className="px-3 py-1">Descanso (min)</th>
                  {locais.map((l) => (
                    <th key={l.id} className="px-3 py-1 text-center font-medium">{l.nome}</th>
                  ))}
                  {periodos.map((q, i) => (
                    <th key={`p${q.id}`} className={`px-3 py-1 text-center font-medium ${i === 0 ? "border-l" : ""}`}>
                      {q.nome}
                      <span className="block text-xs font-normal text-muted-foreground">{q.horaInicio}–{q.horaFim}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ordenadas.map((m) => {
                  const marcados = new Set(m.locais.map((x) => x.localId));
                  const livre = m.periodos.length === 0; // sem restrição = todos os períodos
                  const periodosMarcados = new Set(m.periodos.map((x) => x.periodoId));
                  return (
                    <tr key={m.id} className="border-b">
                      <td className="py-1 pr-4">{rotulo(m)}</td>
                      <td className="px-3 py-1">
                        <input
                          type="number"
                          name={`descanso:${m.id}`}
                          min={0}
                          max={480}
                          step={1}
                          defaultValue={m.descansoEquipeMin}
                          aria-label={`Descanso de ${rotulo(m)}, em minutos`}
                          className="w-20 rounded-md border bg-background px-2 py-1"
                        />
                      </td>
                      {locais.map((l) => (
                        <td key={l.id} className="px-3 py-1 text-center">
                          <input
                            type="checkbox"
                            name="ml"
                            value={`${m.id}:${l.id}`}
                            defaultChecked={marcados.has(l.id)}
                            aria-label={`${rotulo(m)} em ${l.nome}`}
                          />
                        </td>
                      ))}
                      {periodos.map((q, i) => (
                        <td key={`p${q.id}`} className={`px-3 py-1 text-center ${i === 0 ? "border-l" : ""}`}>
                          <input
                            type="checkbox"
                            name="mp"
                            value={`${m.id}:${q.id}`}
                            defaultChecked={livre || periodosMarcados.has(q.id)}
                            aria-label={`${rotulo(m)} no período ${q.nome}`}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Button type="submit">Salvar</Button>
        </form>
      )}

      <p className="max-w-3xl border-t pt-4 text-xs text-muted-foreground">
        Depois de salvar, volte ao Agendamento para distribuir os jogos.
      </p>
    </main>
  );
}
