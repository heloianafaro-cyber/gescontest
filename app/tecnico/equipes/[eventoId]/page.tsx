import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { situacaoInscricao } from "@/modules/eventos/inscricoes";
import { criarEquipe, excluirEquipe, definirResponsaveis } from "@/modules/equipes/acoes";
import { salvarOrdemTabuleiros } from "@/modules/equipes/acoes-tabuleiros";
import { FormEquipe } from "@/components/form-equipe";
import { BotaoConfirmar } from "@/components/botao-confirmar";
import { Button } from "@/components/ui/button";
import { nomeModalidade } from "@/modules/eventos/nome-modalidade";
import { categoriasDoJson, pesoCabe } from "@/modules/torneios/judo-equipes";

export const instant = false;

const rotuloNaipe = { MASCULINO: "Masculino", FEMININO: "Feminino", MISTO: "Misto" } as const;

export default async function EquipesDoEvento({
  params,
  searchParams,
}: {
  params: Promise<{ eventoId: string }>;
  searchParams: Promise<{ ok?: string; erro?: string }>;
}) {
  const aviso = await searchParams;
  const sessao = await exigirPerfil("TECNICO");
  const { eventoId: texto } = await params;
  const eventoId = Number(texto);
  if (!Number.isInteger(eventoId)) notFound();

  const chefe = await prisma.usuario.findUnique({
    where: { id: Number(sessao.user.id) },
    select: { delegacaoId: true, delegacao: true },
  });
  if (!chefe?.delegacaoId) {
    return (
      <main className="space-y-3 p-8">
        <h1 className="text-xl font-semibold">Equipes</h1>
        <p>Sua conta ainda não está ligada a uma delegação. Fale com o coordenador.</p>
        <Link href="/tecnico" className="text-sm underline">Voltar</Link>
      </main>
    );
  }

  // RN299: a delegação pertence a um único evento; o chefe só vê as equipes dele.
  if (chefe.delegacao?.eventoId !== eventoId) notFound();

  const evento = await prisma.evento.findUnique({
    where: { id: eventoId },
    include: {
      modalidades: {
        orderBy: { nome: "asc" },
        include: {
          mae: { select: { nome: true } },
          torneios: { select: { tabuleiros: true, naipe: true, categoriasEquipe: true } },
          equipes: {
            where: { delegacaoId: chefe.delegacaoId },
            orderBy: { nome: "asc" },
            include: {
              auxiliares: { select: { auxiliarId: true } },
              _count: { select: { atletas: true } },
              atletas: { select: { atletaId: true, tabuleiro: true, pesoKg: true, atleta: { select: { nome: true } } } },
            },
          },
        },
      },
    },
  });
  if (!evento) notFound();

  const auxiliares = await prisma.auxiliar.findMany({
    where: { delegacaoId: chefe.delegacaoId },
    orderBy: { nome: "asc" },
  });
  const situacao = situacaoInscricao(evento);

  const porNome = (a: { nome: string; mae: { nome: string } | null }, b: { nome: string; mae: { nome: string } | null }) =>
    nomeModalidade(a).localeCompare(nomeModalidade(b), "pt-BR");
  const coletivas = evento.modalidades.filter((m) => m.tipo === "COLETIVA").sort(porNome);
  const individuais = evento.modalidades.filter((m) => m.tipo === "INDIVIDUAL").sort(porNome);

  return (
    <main className="space-y-8 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">
          {evento.nome} — equipes de {chefe.delegacao?.nome}
        </h1>
        <p className="text-sm text-muted-foreground">
          {situacao.aberta ? "Inscrições abertas." : situacao.motivo}
        </p>
        <Link href="/tecnico" className="text-sm underline">Voltar</Link>
      </div>

      {aviso.ok && <p className="text-sm text-green-700">{aviso.ok}</p>}
      {aviso.erro && <p className="text-sm text-red-600">{aviso.erro}</p>}

      {coletivas.length === 0 && <p>Este evento não tem modalidades coletivas.</p>}

      {coletivas.map((m) => (
        <section key={m.id} className="space-y-3">
          <h2 className="font-medium">
            {nomeModalidade(m)}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              ({m.minAtletas === m.maxAtletas ? m.maxAtletas : `${m.minAtletas} a ${m.maxAtletas}`} atletas por equipe)
            </span>
          </h2>

          {m.equipes.length === 0 && <p className="text-sm">Sua delegação ainda não tem equipes nesta modalidade.</p>}
          <ul className="max-w-xl space-y-3">
            {m.equipes.map((eq) => {
              const marcados = new Set(eq.auxiliares.map((a) => a.auxiliarId));
              return (
                <li key={eq.id} className="space-y-3 rounded-lg border p-4">
                  <div>
                    <p className="font-medium">{eq.nome}</p>
                    <p className="text-sm text-muted-foreground">
                      {rotuloNaipe[eq.naipe]} · {eq._count.atletas} atletas
                    </p>
                  </div>

                  {m.formatoPlacar === "MENTE" && (() => {
                    // RN295: ordem dos tabuleiros do xadrez (damas, dominó) por equipes; 1 = primeiro tabuleiro, em branco = reserva.
                    const precisa = Math.max(0, ...m.torneios.map((t) => t.tabuleiros ?? 0));
                    const escalados = eq.atletas.filter((a) => a.tabuleiro !== null).length;
                    return (
                      <form action={salvarOrdemTabuleiros.bind(null, eq.id)} className="space-y-2 rounded-lg border border-dashed p-3">
                        <p className="text-sm font-medium">Tabuleiros</p>
                        <p className="text-xs text-muted-foreground">
                          Dê a cada atleta o número do tabuleiro em que joga (1 = primeiro). Deixe em branco quem fica de reserva.
                          O Staff pode trocar a escalação em um confronto específico.
                        </p>
                        {precisa > 0 && (
                          <p className={escalados < precisa ? "text-sm font-medium text-amber-700" : "text-sm text-muted-foreground"}>
                            {escalados < precisa ? "⚠ " : ""}Tabuleiros do torneio: {precisa}. Escalados: {escalados}.
                          </p>
                        )}
                        {eq.atletas.length === 0 && <p className="text-sm">A equipe ainda não tem atletas.</p>}
                        <ul className="space-y-1">
                          {[...eq.atletas]
                            .sort((a, b) => (a.tabuleiro ?? 99) - (b.tabuleiro ?? 99) || a.atleta.nome.localeCompare(b.atleta.nome, "pt-BR"))
                            .map((a) => (
                              <li key={a.atletaId} className="flex items-center justify-between gap-3 text-sm">
                                <span>{a.atleta.nome}</span>
                                <input
                                  type="number"
                                  name={`t:${a.atletaId}`}
                                  min={1}
                                  max={10}
                                  defaultValue={a.tabuleiro ?? ""}
                                  aria-label={`Tabuleiro de ${a.atleta.nome}`}
                                  className="w-20 rounded-md border bg-background px-2 py-1"
                                />
                              </li>
                            ))}
                        </ul>
                        {eq.atletas.length > 0 && <Button type="submit" size="sm" variant="outline">Salvar ordem</Button>}
                      </form>
                    );
                  })()}

                  {m.formatoPlacar === "LUTA" && (() => {
                    // RN306: luta por equipes. A categoria de peso de cada lutador vem do torneio da equipe.
                    const torneio = m.torneios.find((t) => (!t.naipe || t.naipe === eq.naipe) && categoriasDoJson(t.categoriasEquipe).length > 0);
                    const cats = torneio ? categoriasDoJson(torneio.categoriasEquipe) : [];
                    if (cats.length === 0) {
                      return (
                        <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                          O coordenador ainda não definiu as categorias do confronto por equipes para este naipe.
                        </p>
                      );
                    }
                    const ocupadas = new Set(eq.atletas.map((a) => a.tabuleiro).filter((n): n is number => n !== null));
                    const vazias = cats.filter((_, i) => !ocupadas.has(i + 1));
                    return (
                      <form action={salvarOrdemTabuleiros.bind(null, eq.id)} className="space-y-2 rounded-lg border border-dashed p-3">
                        <p className="text-sm font-medium">Escalação por categoria de peso</p>
                        <p className="text-xs text-muted-foreground">
                          Escolha a categoria em que cada atleta luta (um por categoria). Quem fica sem categoria é reserva.
                          O peso informado do atleta precisa caber na categoria. O Staff pode trocar a escalação em um confronto específico.
                        </p>
                        {vazias.length > 0 && (
                          <p className="text-sm font-medium text-amber-700">
                            ⚠ Sem lutador em: {vazias.map((c) => c.nome).join(", ")} (o combate dá vitória à outra equipe).
                          </p>
                        )}
                        {eq.atletas.length === 0 && <p className="text-sm">A equipe ainda não tem atletas.</p>}
                        <ul className="space-y-1">
                          {[...eq.atletas]
                            .sort((a, b) => (a.tabuleiro ?? 99) - (b.tabuleiro ?? 99) || a.atleta.nome.localeCompare(b.atleta.nome, "pt-BR"))
                            .map((a) => {
                              const peso = a.pesoKg != null ? Number(a.pesoKg) : null;
                              const sugestao = peso !== null ? cats.findIndex((c) => pesoCabe(c, peso)) + 1 : 0;
                              return (
                                <li key={a.atletaId} className="flex items-center justify-between gap-3 text-sm">
                                  <span>
                                    {a.atleta.nome}
                                    <span className="text-muted-foreground">
                                      {peso !== null ? ` · ${String(peso).replace(".", ",")} kg` : " · peso não informado"}
                                      {sugestao > 0 ? ` · cabe em ${cats[sugestao - 1].nome}` : ""}
                                    </span>
                                  </span>
                                  <select
                                    name={`t:${a.atletaId}`}
                                    defaultValue={a.tabuleiro ?? ""}
                                    aria-label={`Categoria de ${a.atleta.nome}`}
                                    className="rounded-md border bg-background px-2 py-1"
                                  >
                                    <option value="">Reserva</option>
                                    {cats.map((c, i) => (
                                      <option key={c.nome} value={i + 1}>{c.nome}</option>
                                    ))}
                                  </select>
                                </li>
                              );
                            })}
                        </ul>
                        {eq.atletas.length > 0 && <Button type="submit" size="sm" variant="outline">Salvar escalação</Button>}
                      </form>
                    );
                  })()}

                  <form action={definirResponsaveis} className="space-y-2">
                    <input type="hidden" name="equipeId" value={eq.id} />
                    <p className="text-sm font-medium">Técnicos/assistentes responsáveis</p>
                    {auxiliares.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Cadastre antes em{" "}
                        <Link href="/tecnico/auxiliares" className="underline">Técnicos e assistentes</Link>.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {auxiliares.map((a) => (
                          <label key={a.id} className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              name="auxiliarIds"
                              value={a.id}
                              defaultChecked={marcados.has(a.id)}
                            />
                            {a.nome}
                          </label>
                        ))}
                        <Button type="submit" variant="outline">Salvar responsáveis</Button>
                      </div>
                    )}
                  </form>

                  {situacao.aberta && (
                    <form action={excluirEquipe}>
                      <input type="hidden" name="equipeId" value={eq.id} />
                      <BotaoConfirmar mensagem={`Excluir a equipe "${eq.nome}"? Os atletas saem dela.`}>
                        Excluir equipe
                      </BotaoConfirmar>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>

          {situacao.aberta && (
            <div className="max-w-md space-y-2">
              <h3 className="text-sm font-medium">Nova equipe em {nomeModalidade(m)}</h3>
              <FormEquipe acao={criarEquipe.bind(null, m.id)} />
            </div>
          )}
        </section>
      ))}

      {individuais.length > 0 && (
        <section className="space-y-1">
          <h2 className="font-medium">Modalidades individuais</h2>
          <p className="max-w-xl text-sm text-muted-foreground">
            Nestas modalidades não se cria equipe: a equipe de 1 atleta nasce sozinha quando o atleta é inscrito
            (próxima parte). Modalidades: {individuais.map((m) => nomeModalidade(m)).join(", ")}.
          </p>
        </section>
      )}
    </main>
  );
}
