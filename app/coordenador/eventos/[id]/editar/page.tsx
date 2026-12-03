import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { editarEvento, excluirEvento } from "@/modules/eventos/acoes";
import { FormEvento } from "@/components/form-evento";
import { ExcluirEvento } from "@/components/excluir-evento";
import { PainelExclusao } from "@/components/painel-exclusao";

export const instant = false;

export default async function EditarEvento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const eventoId = Number(id);
  if (!Number.isInteger(eventoId)) notFound();

  const { sessao, evento } = await exigirCoordenadorDoEvento(eventoId);

  const [coordenadores, aprovacoes, recursosAbertos] = await Promise.all([
    prisma.eventoCoordenador.findMany({
      where: { eventoId },
      include: { usuario: { select: { id: true, nome: true } } },
      orderBy: { usuario: { nome: "asc" } },
    }),
    prisma.eventoExclusaoAprovacao.findMany({ where: { eventoId }, select: { usuarioId: true } }),
    // RN235: recursos de jogos aguardando decisão
    prisma.recursoDisputa.count({ where: { status: "ABERTO", disputa: { torneio: { modalidade: { eventoId } } } } }),
  ]);

  const links: (readonly [string, string])[] = [
    ["coordenadores", "Gerenciar coordenadores"],
    ["modalidades", "Modalidades"],
    ["delegacoes", "Delegações"],
    ["regulamentos", "Regulamentos"],
    ["conferencia", "Conferência"],
    ["listas", "Listas de atletas"],
    ["agenda", "Agendamento"],
    ["boletins", "Boletins"],
    ["recursos", recursosAbertos > 0 ? `Recursos de jogos (${recursosAbertos} em análise)` : "Recursos de jogos"],
  ];
  if (evento.pedeDadosBancarios) links.push(["dados-bancarios", "Dados bancários"]);

  return (
    <main className="space-y-8 p-8">
      <div className="flex flex-wrap gap-4">
        <Link href="/coordenador" className="text-sm underline">← Área do coordenador</Link>
        <Link href="/coordenador/eventos" className="text-sm underline">← Eventos</Link>
      </div>
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Editar evento</h1>
        <nav className="flex flex-wrap gap-4 text-sm">
          {links.map(([caminho, rotulo]) => (
            <Link key={caminho} href={`/coordenador/eventos/${evento.id}/${caminho}`} className="underline">
              {rotulo}
            </Link>
          ))}
        </nav>
        <FormEvento
          acao={editarEvento.bind(null, evento.id)}
          rotuloBotao="Salvar alterações"
          evento={evento}
        />
      </div>

      {coordenadores.length > 1 ? (
        <PainelExclusao
          eventoId={evento.id}
          meuId={Number(sessao.user.id)}
          coordenadores={coordenadores.map((c) => c.usuario)}
          aprovaramIds={aprovacoes.map((a) => a.usuarioId)}
        />
      ) : (
        <ExcluirEvento acao={excluirEvento.bind(null, evento.id)} nomeEvento={evento.nome} />
      )}
    </main>
  );
}
