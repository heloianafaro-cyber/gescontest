import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { vincularDelegacaoAoEvento } from "@/modules/delegacoes/acoes";
import { Button } from "@/components/ui/button";

export const instant = false;

const estiloSelect =
  "h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-2";

// RN299: as delegações agora ficam dentro de cada evento. Esta página leva até elas e
// liga ao evento as delegações antigas (criadas antes da regra) que ainda não têm evento.
export default async function Delegacoes() {
  const sessao = await exigirPerfil("PROF");
  const eventos = await prisma.evento.findMany({
    where: { coordenadores: { some: { usuarioId: Number(sessao.user.id) } } },
    orderBy: { dataInicio: "desc" },
    select: { id: true, nome: true, _count: { select: { delegacoes: true } } },
  });
  const semEvento = await prisma.delegacao.findMany({
    where: { eventoId: null, profId: Number(sessao.user.id) },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });

  return (
    <main className="space-y-6 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Delegações</h1>
        <p className="max-w-xl text-sm text-muted-foreground">
          Cada delegação pertence a um evento. Escolha o evento para ver e cadastrar as delegações dele.
        </p>
        <Link href="/coordenador" className="text-sm underline">Voltar</Link>
      </div>

      {eventos.length === 0 && <p>Você ainda não coordena nenhum evento.</p>}
      <ul className="max-w-xl space-y-2">
        {eventos.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <div className="text-sm">
              <p className="font-medium">{e.nome}</p>
              <p className="text-muted-foreground">{e._count.delegacoes} delegação(ões)</p>
            </div>
            <Link href={`/coordenador/eventos/${e.id}/delegacoes`} className="text-sm underline">Abrir</Link>
          </li>
        ))}
      </ul>

      {semEvento.length > 0 && eventos.length > 0 && (
        <section className="max-w-xl space-y-3 rounded-lg border border-amber-300 p-4">
          <h2 className="font-medium">Delegações antigas, sem evento</h2>
          <p className="text-sm text-muted-foreground">
            Estas delegações foram criadas antes de cada uma passar a pertencer a um evento. Ligue cada uma ao seu evento
            para que o chefe e os atletas dela voltem a funcionar.
          </p>
          <ul className="space-y-2">
            {semEvento.map((d) => (
              <li key={d.id}>
                <form action={vincularDelegacaoAoEvento} className="flex flex-wrap items-center gap-2 text-sm">
                  <input type="hidden" name="delegacaoId" value={d.id} />
                  <span className="min-w-32 font-medium">{d.nome}</span>
                  <select name="eventoId" required defaultValue="" className={estiloSelect} aria-label={`Evento de ${d.nome}`}>
                    <option value="" disabled>Evento...</option>
                    {eventos.map((e) => (
                      <option key={e.id} value={e.id}>{e.nome}</option>
                    ))}
                  </select>
                  <Button type="submit" size="sm" variant="outline">Ligar ao evento</Button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
