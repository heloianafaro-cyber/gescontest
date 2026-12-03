import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { criarDelegacao, excluirDelegacao, renomearDelegacao } from "@/modules/delegacoes/acoes";
import { FormDelegacao } from "@/components/form-delegacao";
import { BotaoConfirmar } from "@/components/botao-confirmar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const instant = false;

// RN299: as delegações pertencem ao evento; o chefe de cada uma é criado em "Contas".
export default async function DelegacoesDoEvento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const eventoId = Number(id);
  if (!Number.isInteger(eventoId)) notFound();
  await exigirCoordenadorDoEvento(eventoId);

  const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { nome: true } });
  if (!evento) notFound();
  const delegacoes = await prisma.delegacao.findMany({
    where: { eventoId },
    orderBy: { nome: "asc" },
    select: {
      id: true,
      nome: true,
      membros: { select: { tipo: true } },
      _count: { select: { equipes: true } },
    },
  });

  return (
    <main className="space-y-6 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Delegações — {evento.nome}</h1>
        <p className="max-w-xl text-sm text-muted-foreground">
          Delegação é o grupo de atletas que forma equipes para este evento. Cada delegação pertence a um único evento
          e tem um chefe de delegação, que você cria em{" "}
          <Link href="/coordenador/contas" className="underline">Contas</Link>.
        </p>
        <Link href={`/coordenador/eventos/${eventoId}/editar`} className="text-sm underline">Voltar ao evento</Link>
      </div>

      {delegacoes.length === 0 && <p>Nenhuma delegação neste evento ainda.</p>}
      <ul className="max-w-xl space-y-3">
        {delegacoes.map((d) => {
          const chefes = d.membros.filter((m) => m.tipo === "TECNICO").length;
          const atletas = d.membros.filter((m) => m.tipo === "ATLETA").length;
          return (
            <li key={d.id} className="space-y-2 rounded-lg border p-4">
              <p className="font-medium">{d.nome}</p>
              <p className="text-sm text-muted-foreground">
                {chefes === 0 ? "⚠ sem chefe de delegação" : `${chefes} chefe(s)`} · {atletas} atleta(s) · {d._count.equipes} equipe(s)
              </p>
              <form action={renomearDelegacao.bind(null, eventoId)} className="flex items-end gap-2">
                <input type="hidden" name="delegacaoId" value={d.id} />
                <Input name="nome" defaultValue={d.nome} className="max-w-xs" aria-label="Novo nome" />
                <Button type="submit" variant="outline" size="sm">Renomear</Button>
              </form>
              <form action={excluirDelegacao.bind(null, eventoId)}>
                <input type="hidden" name="delegacaoId" value={d.id} />
                <BotaoConfirmar mensagem={`Excluir a delegação "${d.nome}"? As equipes e os técnicos dela serão apagados, e os atletas e o chefe ficam sem delegação.`}>
                  Excluir delegação
                </BotaoConfirmar>
              </form>
            </li>
          );
        })}
      </ul>

      <section className="space-y-2">
        <h2 className="font-medium">Nova delegação</h2>
        <FormDelegacao acao={criarDelegacao.bind(null, eventoId)} />
      </section>
    </main>
  );
}
