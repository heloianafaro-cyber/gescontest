import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { JogoLinha } from "@/components/jogo-publico";
import { jogosDoTorneio } from "@/modules/publico/consultas";
import { agruparPorFase } from "@/modules/publico/chave";
import { tabelasDoTorneio, rankingDosMelhores } from "@/modules/torneios/classificacao-db";
import { RankingMelhoresTabela } from "@/components/ranking-melhores";
import { podioDoTorneio } from "@/modules/publico/podio-db";
import { PodioTorneio } from "@/components/podio-torneio";
import { pontosTexto, termos } from "@/modules/torneios/exibicao";
import { marcasDoTorneio } from "@/modules/publico/marcas-db";
import { provasAgendadas } from "@/modules/publico/provas-db";
import { chaveDia, horaBahia, rotuloDia } from "@/modules/publico/formato";

export const instant = false;

// RN215: classificação (rodízio e grupos) e jogos por fase (chave), só com nomes de equipes.
export default async function TorneioPublico({ params }: { params: Promise<{ eventoId: string; torneioId: string }> }) {
  const p = await params;
  const eventoId = Number(p.eventoId);
  const torneioId = Number(p.torneioId);
  if (!Number.isInteger(eventoId) || !Number.isInteger(torneioId)) notFound();

  const dados = await tabelasDoTorneio(prisma, torneioId);
  if (!dados || dados.torneio.modalidade.eventoId !== eventoId) notFound();

  const t = dados.torneio;
  const nome = (id: number) => dados.nomes.get(id) ?? "—";
  const k = t.classificadosPorGrupo ?? 0;

  const jogos = (await jogosDoTorneio(torneioId)).filter((j) => j.resultado.status !== "CANCELADA");
  const porId = new Map(t.disputas.map((d) => [d.id, d]));
  const fases = agruparPorFase(jogos.map((j) => ({ ...j, numero: porId.get(j.id)?.numero ?? null, rodada: porId.get(j.id)?.rodada ?? null })));

  const modalidade = t.modalidade.nome;
  const podio = await podioDoTorneio(torneioId);
  const ranking = rankingDosMelhores(dados);
  const marcas = await marcasDoTorneio(torneioId);
  const horarioDaProva = marcas ? (await provasAgendadas({ torneioId }))[0] ?? null : null;

  return (
    <main className="mx-auto max-w-4xl space-y-8 p-6 sm:p-8">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold">{modalidade} · {t.nome}</h1>
        <div className="flex gap-4 text-sm">
          <Link href={`/classificacao/${eventoId}`} className="underline">Outros torneios</Link>
          <Link href={`/jogos/${eventoId}?modalidade=${t.modalidadeId}`} className="underline">Competições desta modalidade</Link>
        </div>
        {horarioDaProva && (
          <p className="text-sm text-muted-foreground">
            <span className="capitalize">{rotuloDia(chaveDia(horarioDaProva.inicio))}</span>, das {horaBahia(horarioDaProva.inicio)} às {horaBahia(horarioDaProva.fim)}
            {horarioDaProva.local ? ` · ${horarioDaProva.local}` : ""}
          </p>
        )}
      </header>

      {podio?.completo && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="text-lg font-semibold">Pódio</h2>
          <PodioTorneio podio={podio} />
        </section>
      )}

      {dados.tabelas.map((tab) => (
        <section key={tab.grupo ?? 0} className="space-y-2">
          <h2 className="text-lg font-semibold">
            {tab.grupo !== null ? `Grupo ${String.fromCharCode(64 + tab.grupo)}` : "Classificação"}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-1 pr-2">#</th>
                  <th className="pr-2">Equipe</th>
                  <th className="pr-2">P</th>
                  <th className="pr-2">J</th>
                  <th className="pr-2">V</th>
                  <th className="pr-2">E</th>
                  <th className="pr-2">D</th>
                  {t.sistemaDisputa === "SUICO" ? (
                  <>
                    <th className="pr-2" title="Buchholz: soma dos pontos dos adversários">Buch.</th>
                    <th className="pr-2" title="Buchholz sem o pior resultado">Buch.-1</th>
                    <th className="pr-2" title="Sonneborn-Berger">S-B</th>
                  </>
                ) : t.tabuleiros != null ? (
                  <>
                    <th className="pr-2" title="Pontos de tabuleiro a favor">Tab. +</th>
                    <th className="pr-2" title="Pontos de tabuleiro contra">Tab. -</th>
                  </>
                ) : (
                  <>
                    <th className="pr-2">+</th>
                    <th className="pr-2">-</th>
                    <th className="pr-2">Saldo</th>
                  </>
                )}
                </tr>
              </thead>
              <tbody>
                {tab.linhas.map((l) => (
                  <tr key={l.equipeId} className={`border-b ${tab.grupo !== null && l.posicao <= k ? "bg-muted font-bold" : ""}`}>
                    <td className="py-1 pr-2">{l.posicao}º</td>
                    <td className="pr-2">
                      {nome(l.equipeId)}
                      {tab.grupo !== null && l.posicao <= k && <span className="ml-2 text-xs font-normal text-muted-foreground">classificado</span>}
                    </td>
                    <td className="pr-2">{pontosTexto(l.pontos, t.modalidade.formatoPlacar)}</td>
                    <td className="pr-2">{l.jogos}</td>
                    <td className="pr-2">{l.vitorias}</td>
                    <td className="pr-2">{l.empates}</td>
                    <td className="pr-2">{l.derrotas}</td>
                    {t.sistemaDisputa === "SUICO" ? (
                      <>
                        <td className="pr-2">{pontosTexto(l.buchholz, "MENTE")}</td>
                        <td className="pr-2">{pontosTexto(l.buchholzCorte1, "MENTE")}</td>
                        <td className="pr-2">{(l.sonneborn / 2).toLocaleString("pt-BR")}</td>
                      </>
                    ) : t.tabuleiros != null ? (
                      <>
                        <td className="pr-2">{pontosTexto(l.pro, "MENTE")}</td>
                        <td className="pr-2">{pontosTexto(l.contra, "MENTE")}</td>
                      </>
                    ) : (
                      <>
                        <td className="pr-2">{l.pro}</td>
                        <td className="pr-2">{l.contra}</td>
                        <td className="pr-2">{l.saldo}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {tab.grupo !== null && k > 0 && (
            <p className="text-xs text-muted-foreground">Em negrito e com fundo: classificados para o mata-mata ({k} por grupo).</p>
          )}
        </section>
      ))}

      {ranking && t.melhoresPosicao && t.melhoresVagas && (
        <RankingMelhoresTabela ranking={ranking} nomes={dados.nomes} posicao={t.melhoresPosicao} vagas={t.melhoresVagas} />
      )}

      {marcas && marcas.baterias.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Baterias</h2>
          {marcas.baterias.map((b) => (
            <div key={b.numero ?? "sem"} className="space-y-1">
              <h3 className="border-b text-sm font-semibold">{b.numero === null ? "Sem bateria" : `Bateria ${b.numero}`}</h3>
              <ul className="text-sm">
                {b.itens.map((i, k) => (
                  <li key={k} className="flex gap-2">
                    <span className="w-14 text-muted-foreground">{i.raia ? `Raia ${i.raia}` : ""}</span>
                    <span>{i.nome} <span className="text-xs text-muted-foreground">({i.delegacao})</span></span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {marcas && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Resultado por marca</h2>
          {marcas.linhas.length === 0 && <p className="text-sm">Nenhuma marca foi divulgada ainda.</p>}
          {marcas.linhas.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-1 pr-2">#</th>
                  <th className="pr-2">Equipe</th>
                  <th className="pr-2">Delegação</th>
                  {marcas.baterias.length > 0 && <th className="pr-2">Bateria</th>}
                  <th>Marca</th>
                </tr>
              </thead>
              <tbody>
                {marcas.linhas.map((l, i) => (
                  <tr key={i} className="border-b">
                    <td className="py-1 pr-2">{l.posicao}º</td>
                    <td className="pr-2">{l.nome}</td>
                    <td className="pr-2">{l.delegacao}</td>
                    {marcas.baterias.length > 0 && <td className="pr-2">{l.bateria ?? "—"}</td>}
                    <td className="font-medium">{l.marca}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {marcas.semMarca.length > 0 && (
            <p className="text-xs text-muted-foreground">Sem marca: {marcas.semMarca.map((s) => `${s.nome} (${s.delegacao})`).join(", ")}.</p>
          )}
          {marcas.pendentes > 0 && <p className="text-xs text-muted-foreground">{marcas.pendentes} participante(s) ainda sem marca.</p>}
        </section>
      )}

      {!marcas && (
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">
          {t.sistemaDisputa === "RODIZIO" ? `${termos(t.modalidade.formatoPlacar).Jogos} por rodada` : `${termos(t.modalidade.formatoPlacar).Jogos} e chave`}
        </h2>
        {fases.length === 0 && <p className="text-sm">Os {termos(t.modalidade.formatoPlacar).jogos} deste torneio ainda não foram gerados.</p>}
        {fases.map((f) => (
          <div key={f.fase} className="space-y-1">
            <h3 className="border-b text-sm font-semibold">{f.fase}</h3>
            <ul>
              {f.jogos.map((j) => (
                <JogoLinha key={j.id} jogo={j} mostrarModalidade={false} />
              ))}
            </ul>
          </div>
        ))}
      </section>
      )}
    </main>
  );
}
