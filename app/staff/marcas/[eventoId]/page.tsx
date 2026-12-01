import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { salvarMarcas } from "@/modules/torneios/acoes-marcas";
import { FormMarcas } from "@/components/form-marcas";

export const instant = false;

export default async function MarcasDoEvento({
  params,
  searchParams,
}: {
  params: Promise<{ eventoId: string }>;
  searchParams: Promise<{ erro?: string; ok?: string }>;
}) {
  await exigirPerfil("STAFF");
  const eventoId = Number((await params).eventoId);
  const { erro, ok } = await searchParams;
  if (!Number.isInteger(eventoId)) notFound();

  const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { nome: true } });
  if (!evento) notFound();

  const torneios = await prisma.torneio.findMany({
    where: { modalidade: { eventoId, formatoPlacar: "MARCA" } },
    orderBy: [{ modalidade: { nome: "asc" } }, { nome: "asc" }],
    select: {
      id: true,
      nome: true,
      modalidade: { select: { nome: true, marcaMenorMelhor: true, mae: { select: { nome: true } } } },
      participantes: { select: { equipeId: true, marca: true, semMarca: true, bateria: true, raia: true, equipe: { select: { nome: true, delegacao: { select: { nome: true } } } } } },
    },
  });

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-xl font-semibold">Marcas das provas · {evento.nome}</h1>
      <Link href="/staff/jogos" className="text-sm underline">Voltar</Link>
      {erro && <p className="rounded border border-red-300 p-2 text-sm text-red-700">{erro}</p>}
      {ok && <p className="rounded border p-2 text-sm">Marcas salvas.</p>}
      {torneios.length === 0 && <p className="text-sm">Este evento não tem provas de marca.</p>}
      {torneios.map((t) => (
        <section key={t.id} className="space-y-2">
          <h2 className="font-medium">{t.modalidade.mae ? `${t.modalidade.mae.nome} — ` : ""}{t.modalidade.nome} · {t.nome}</h2>
          <FormMarcas
            menorMelhor={t.modalidade.marcaMenorMelhor ?? false}
            action={salvarMarcas.bind(null, eventoId, t.id, `/staff/marcas/${eventoId}`)}
            participantes={t.participantes.map((p) => ({ equipeId: p.equipeId, nome: p.equipe.nome, delegacao: p.equipe.delegacao.nome, marca: p.marca, semMarca: p.semMarca, bateria: p.bateria, raia: p.raia }))}
          />
        </section>
      ))}
    </main>
  );
}
