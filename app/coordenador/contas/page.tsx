import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { criarStaff, criarChefe, redefinirSenha, alternarAtivoPorCoordenador } from "@/modules/usuarios/contas";
import { FormConta } from "@/components/form-conta";
import { FormRedefinir } from "@/components/form-redefinir";
import { BotaoConfirmar } from "@/components/botao-confirmar";

export const instant = false;

const dia = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Bahia" });

export default async function Contas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sessao = await exigirPerfil("PROF");
  const { ok, erro } = await searchParams;
  const meuId = Number(sessao.user.id);

  const [staff, chefes, delegacoes, coordenados] = await Promise.all([
    prisma.usuario.findMany({ where: { tipo: "STAFF" }, orderBy: [{ ativo: "desc" }, { nome: "asc" }] }),
    prisma.usuario.findMany({
      where: { tipo: "TECNICO" },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      include: { delegacao: { include: { evento: { select: { nome: true } } } } },
    }),
    // RN299: só delegações dos eventos que este coordenador coordena.
    prisma.delegacao.findMany({
      where: { evento: { coordenadores: { some: { usuarioId: meuId } } } },
      orderBy: [{ eventoId: "asc" }, { nome: "asc" }],
      include: { evento: { select: { nome: true } } },
    }),
    prisma.eventoCoordenador.findMany({ where: { usuarioId: meuId }, select: { eventoId: true } }),
  ]);
  const opcoes = delegacoes.map((d) => ({ id: d.id, nome: `${d.nome} — ${d.evento?.nome ?? "sem evento"}` }));
  const meusEventos = new Set(coordenados.map((c) => c.eventoId));

  // Quem desativou cada conta (RN316).
  const idsQuem = [...staff, ...chefes].map((u) => u.desativadoPorId).filter((x): x is number => x != null);
  const quem = new Map(
    (await prisma.usuario.findMany({ where: { id: { in: idsQuem } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome])
  );

  type Conta = (typeof staff)[number];
  function Situacao({ u }: { u: Conta }) {
    if (u.ativo) return null;
    return (
      <p className="text-sm text-muted-foreground">
        Desativada{u.desativadoEm ? ` em ${dia(u.desativadoEm)}` : ""}
        {u.desativadoPorId ? ` por ${quem.get(u.desativadoPorId) ?? "outro usuário"}` : ""}
      </p>
    );
  }
  function Botao({ u, pode }: { u: Conta; pode: boolean }) {
    if (!pode) {
      return <p className="text-xs text-muted-foreground">Só os coordenadores do evento desta delegação gerenciam esta conta.</p>;
    }
    return (
      <form action={alternarAtivoPorCoordenador}>
        <input type="hidden" name="usuarioId" value={u.id} />
        <input type="hidden" name="ativar" value={u.ativo ? "0" : "1"} />
        {u.ativo ? (
          <BotaoConfirmar mensagem={`Desativar a conta de ${u.nome}? Ela perde o acesso na hora, mas o histórico fica e você pode reativar depois.`}>
            Desativar conta
          </BotaoConfirmar>
        ) : (
          <BotaoConfirmar mensagem={`Reativar a conta de ${u.nome}?`}>Reativar conta</BotaoConfirmar>
        )}
      </form>
    );
  }

  return (
    <main className="space-y-8 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Contas de Staff e Chefes de delegação</h1>
        <Link href="/coordenador" className="text-sm underline">Voltar</Link>
      </div>

      {ok && <p className="max-w-xl rounded-md border border-green-600 p-3 text-sm">{ok}</p>}
      {erro && <p className="max-w-xl rounded-md border border-red-600 p-3 text-sm">{erro}</p>}

      <section className="space-y-3">
        <h2 className="font-medium">Staff</h2>
        {staff.length === 0 && <p>Nenhum Staff cadastrado.</p>}
        <ul className="max-w-xl space-y-3">
          {staff.map((u) => (
            <li key={u.id} className="space-y-1 rounded-lg border p-4">
              <p className="font-medium">{u.nome}</p>
              <p className="text-sm">
                {u.email}
                {u.precisaTrocarSenha && u.ativo && " · ainda não trocou a senha provisória"}
              </p>
              <Situacao u={u} />
              <div className="flex flex-wrap items-start gap-4">
                {u.ativo && <FormRedefinir acao={redefinirSenha} usuarioId={u.id} />}
                <Botao u={u} pode />
              </div>
            </li>
          ))}
        </ul>
        <h3 className="text-sm font-medium">Novo Staff</h3>
        <FormConta acao={criarStaff} rotuloBotao="Criar conta de Staff" />
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Chefes de delegação</h2>
        {chefes.length === 0 && <p>Nenhum chefe de delegação cadastrado.</p>}
        <ul className="max-w-xl space-y-3">
          {chefes.map((u) => {
            // Só quem coordena o evento da delegação gerencia o chefe (delegação antiga, sem evento, qualquer coordenador).
            const pode = !u.delegacao?.eventoId || meusEventos.has(u.delegacao.eventoId);
            return (
              <li key={u.id} className="space-y-1 rounded-lg border p-4">
                <p className="font-medium">{u.nome}</p>
                <p className="text-sm">
                  {u.email} · {u.delegacao ? `${u.delegacao.nome} — ${u.delegacao.evento?.nome ?? "sem evento"}` : "sem delegação"}
                  {u.precisaTrocarSenha && u.ativo && " · ainda não trocou a senha provisória"}
                </p>
                <Situacao u={u} />
                <div className="flex flex-wrap items-start gap-4">
                  {u.ativo && <FormRedefinir acao={redefinirSenha} usuarioId={u.id} />}
                  <Botao u={u} pode={pode} />
                </div>
              </li>
            );
          })}
        </ul>
        <h3 className="text-sm font-medium">Novo chefe de delegação</h3>
        {opcoes.length === 0 ? (
          <p className="text-sm">
            Cadastre antes uma delegação dentro de um dos seus eventos, em{" "}
            <Link href="/coordenador/delegacoes" className="underline">Delegações</Link>.
          </p>
        ) : (
          <FormConta acao={criarChefe} rotuloBotao="Criar conta de chefe" delegacoes={opcoes} />
        )}
      </section>
    </main>
  );
}
