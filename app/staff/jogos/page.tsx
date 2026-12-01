import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { CATEGORIAS, categoriaDoFormato } from "@/modules/torneios/categorias";

export const instant = false;

// Registro de resultados do Staff, separado por categoria: jogos, combates e provas de marca (RN271).
export default async function RegistroDeResultados() {
  await exigirPerfil("STAFF");

  const eventos = await prisma.evento.findMany({
    orderBy: { dataInicio: "desc" },
    select: {
      id: true,
      nome: true,
      modalidades: {
        select: {
          formatoPlacar: true,
          tipoJogo: true,
          torneios: { select: { _count: { select: { disputas: true } } } },
        },
      },
    },
  });

  const lista = eventos
    .map((e) => {
      const contagem = new Map<string, number>();
      for (const m of e.modalidades) {
        const categoria = categoriaDoFormato(m.formatoPlacar, m.tipoJogo);
        const n = categoria === "PROVAS" ? m.torneios.length : m.torneios.reduce((soma, t) => soma + t._count.disputas, 0);
        if (n > 0) contagem.set(categoria, (contagem.get(categoria) ?? 0) + n);
      }
      return { id: e.id, nome: e.nome, contagem };
    })
    .filter((e) => e.contagem.size > 0);

  return (
    <main className="space-y-4 p-8">
      <h1 className="text-xl font-semibold">Registro de resultados</h1>
      <Link href="/staff" className="text-sm underline">Voltar</Link>
      {lista.length === 0 && <p>Nenhum evento com resultados a registrar.</p>}
      <ul className="max-w-xl space-y-2">
        {lista.map((e) => (
          <li key={e.id} className="space-y-2 rounded-lg border p-3">
            <p className="text-sm font-medium">{e.nome}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              {CATEGORIAS.filter((c) => e.contagem.has(c.valor)).map((c) => (
                <Link
                  key={c.valor}
                  href={c.valor === "PROVAS" ? `/staff/marcas/${e.id}` : `/staff/jogos/${e.id}?categoria=${c.slug}`}
                  className="underline"
                >
                  {c.rotulo} ({e.contagem.get(c.valor)})
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
