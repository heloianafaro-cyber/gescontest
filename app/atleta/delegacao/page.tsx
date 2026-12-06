import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { cancelarPedido } from "@/modules/usuarios/pedidos-delegacao";
import { FormDelegacaoAtleta } from "@/components/form-delegacao-atleta";
import { BotaoConfirmar } from "@/components/botao-confirmar";

export const instant = false;

export default async function MinhaDelegacao() {
  const sessao = await exigirPerfil("ATLETA");
  const atletaId = Number(sessao.user.id);

  const [atleta, delegacoes, pendente, recusado] = await Promise.all([
    prisma.usuario.findUnique({
      where: { id: atletaId },
      select: { delegacaoId: true, removidoDeDelegacao: true },
    }),
    // RN299: só aparecem delegações ligadas a um evento; o nome do evento ajuda a escolher a certa.
    prisma.delegacao.findMany({
      where: { eventoId: { not: null } },
      orderBy: [{ evento: { dataInicio: "desc" } }, { nome: "asc" }],
      select: { id: true, nome: true, evento: { select: { nome: true } } },
    }),
    // RN318: pedido de entrada aguardando o chefe da delegação escolhida.
    prisma.pedidoDelegacao.findFirst({
      where: { atletaId, status: "PENDENTE" },
      select: { id: true, delegacao: { select: { nome: true, evento: { select: { nome: true } } } } },
    }),
    prisma.pedidoDelegacao.findFirst({
      where: { atletaId, status: "RECUSADO" },
      orderBy: { decididoEm: "desc" },
      select: { delegacao: { select: { nome: true } } },
    }),
  ]);

  const exigeAprovacao = Boolean(atleta?.removidoDeDelegacao);

  return (
    <main className="space-y-4 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Minha delegação</h1>
        <Link href="/atleta" className="text-sm underline">Voltar</Link>
      </div>

      {exigeAprovacao && (
        <p className="max-w-md text-sm text-muted-foreground">
          Você foi retirado da sua delegação anterior. Para entrar em outra, escolha abaixo: o chefe dessa delegação
          precisa aprovar o seu pedido.
        </p>
      )}

      {pendente && (
        <section className="max-w-md space-y-2 rounded-md border border-amber-600 p-3 text-sm">
          <p>
            Pedido enviado para <strong>{pendente.delegacao.nome}</strong>
            {pendente.delegacao.evento ? ` — ${pendente.delegacao.evento.nome}` : ""}. Aguardando a aprovação do chefe.
          </p>
          <form action={cancelarPedido}>
            <input type="hidden" name="pedidoId" value={pendente.id} />
            <BotaoConfirmar mensagem="Cancelar o pedido de entrada?">Cancelar pedido</BotaoConfirmar>
          </form>
        </section>
      )}
      {!pendente && exigeAprovacao && recusado && (
        <p className="max-w-md text-sm text-red-600">
          Seu último pedido, para {recusado.delegacao.nome}, foi recusado. Você pode pedir outra delegação.
        </p>
      )}

      {delegacoes.length === 0 ? (
        <p>Ainda não há delegações cadastradas. Fale com o coordenador.</p>
      ) : (
        <FormDelegacaoAtleta
          delegacoes={delegacoes.map((d) => ({ id: d.id, nome: `${d.nome} — ${d.evento?.nome ?? ""}` }))}
          atualId={atleta?.delegacaoId ?? null}
        />
      )}
    </main>
  );
}
