import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { tirarAtletaDaDelegacao, decidirPedido } from "@/modules/usuarios/pedidos-delegacao";
import { FormIncluirAtleta } from "@/components/form-incluir-atleta";
import { BotaoConfirmar } from "@/components/botao-confirmar";

export const instant = false;

const rotuloFicha = { PENDENTE: "ficha pendente", APROVADA: "ficha aprovada", RECUSADA: "ficha recusada" } as const;

export default async function AtletasDaDelegacao({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sessao = await exigirPerfil("TECNICO");
  const { ok, erro } = await searchParams;

  const chefe = await prisma.usuario.findUnique({
    where: { id: Number(sessao.user.id) },
    select: { delegacaoId: true, delegacao: true },
  });
  if (!chefe?.delegacaoId) {
    return (
      <main className="space-y-3 p-8">
        <h1 className="text-xl font-semibold">Atletas</h1>
        <p>Sua conta ainda não está ligada a uma delegação. Fale com o coordenador.</p>
        <Link href="/tecnico" className="text-sm underline">Voltar</Link>
      </main>
    );
  }

  const [atletas, pedidos] = await Promise.all([
    prisma.usuario.findMany({
      where: { tipo: "ATLETA", delegacaoId: chefe.delegacaoId },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, matricula: true, fichaStatus: true },
    }),
    // RN318: atletas que foram tirados de outra delegação e pedem para entrar nesta.
    prisma.pedidoDelegacao.findMany({
      where: { delegacaoId: chefe.delegacaoId, status: "PENDENTE" },
      orderBy: { criadoEm: "asc" },
      select: { id: true, atleta: { select: { nome: true, matricula: true, fichaStatus: true } } },
    }),
  ]);

  const contagens = await prisma.equipeAtleta.groupBy({
    by: ["atletaId"],
    where: { atletaId: { in: atletas.map((a) => a.id) } },
    _count: { _all: true },
  });
  const inscricoes = new Map(contagens.map((c) => [c.atletaId, c._count._all]));

  return (
    <main className="space-y-6 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Atletas — {chefe.delegacao?.nome}</h1>
        <Link href="/tecnico" className="text-sm underline">Voltar</Link>
      </div>

      {ok && <p className="max-w-xl rounded-md border border-green-600 p-3 text-sm">{ok}</p>}
      {erro && <p className="max-w-xl rounded-md border border-red-600 p-3 text-sm">{erro}</p>}

      {pedidos.length > 0 && (
        <section className="max-w-xl space-y-3">
          <h2 className="font-medium">Pedidos de entrada ({pedidos.length})</h2>
          <p className="text-sm text-muted-foreground">
            Estes atletas foram tirados de uma delegação e pedem para entrar na sua. Só entram se você aprovar.
          </p>
          <ul className="space-y-3">
            {pedidos.map((p) => (
              <li key={p.id} className="space-y-2 rounded-lg border p-4">
                <p className="font-medium">{p.atleta.nome}</p>
                <p className="text-sm text-muted-foreground">
                  Matrícula {p.atleta.matricula ?? "—"}
                  {p.atleta.fichaStatus ? ` · ${rotuloFicha[p.atleta.fichaStatus]}` : ""}
                </p>
                <div className="flex flex-wrap gap-4">
                  <form action={decidirPedido}>
                    <input type="hidden" name="pedidoId" value={p.id} />
                    <input type="hidden" name="decisao" value="aprovar" />
                    <BotaoConfirmar mensagem={`Aprovar a entrada de ${p.atleta.nome} na sua delegação?`}>Aprovar</BotaoConfirmar>
                  </form>
                  <form action={decidirPedido}>
                    <input type="hidden" name="pedidoId" value={p.id} />
                    <input type="hidden" name="decisao" value="recusar" />
                    <BotaoConfirmar mensagem={`Recusar o pedido de ${p.atleta.nome}?`}>Recusar</BotaoConfirmar>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {atletas.length === 0 && <p>Nenhum atleta na delegação ainda.</p>}
      <ul className="max-w-xl space-y-3">
        {atletas.map((a) => (
          <li key={a.id} className="space-y-1 rounded-lg border p-4">
            <p className="font-medium">{a.nome}</p>
            <p className="text-sm text-muted-foreground">
              Matrícula {a.matricula ?? "—"}
              {a.fichaStatus ? ` · ${rotuloFicha[a.fichaStatus]}` : ""} · {inscricoes.get(a.id) ?? 0} inscrições
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href={`/tecnico/atletas/${a.id}`} className="text-sm underline">
                Ver e alterar inscrições
              </Link>
              <form action={tirarAtletaDaDelegacao}>
                <input type="hidden" name="atletaId" value={a.id} />
                <BotaoConfirmar
                  mensagem={`Tirar ${a.nome} da delegação? As inscrições dele nas equipes e provas da sua delegação serão canceladas. Para entrar em outra delegação, ele precisará da aprovação do chefe dela.`}
                >
                  Tirar da delegação
                </BotaoConfirmar>
              </form>
            </div>
          </li>
        ))}
      </ul>

      <div className="space-y-3">
        <h2 className="font-medium">Incluir atleta na delegação</h2>
        <FormIncluirAtleta />
      </div>
    </main>
  );
}
