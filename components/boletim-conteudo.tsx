import { diaCurto, type ConteudoBoletim, type PodioBol, type ProvaBol, type ResultadosBol, type TabelaBol } from "@/modules/boletins/conteudo";
import { CATEGORIAS, type Categoria } from "@/modules/torneios/categorias";

const MEDALHA: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

type Grupo = {
  categoria: Categoria | null;
  resultados: ResultadosBol[];
  tabelas: TabelaBol[];
  podios: PodioBol[];
  provas: ProvaBol[];
};

// RN288: o boletim separa os resultados por categoria (invasão, rede e parede, alvo, combates, provas, esportes da mente).
// Boletins antigos não têm categoria e saem em um bloco só; com uma categoria só, não há títulos de categoria.
function agrupar(c: ConteudoBoletim): Grupo[] {
  const mapa = new Map<Categoria | null, Grupo>();
  const pegar = (k: Categoria | null) => {
    if (!mapa.has(k)) mapa.set(k, { categoria: k, resultados: [], tabelas: [], podios: [], provas: [] });
    return mapa.get(k)!;
  };
  for (const r of c.resultados) pegar(r.categoria ?? null).resultados.push(r);
  for (const t of c.tabelas) pegar(t.categoria ?? null).tabelas.push(t);
  for (const p of c.podios) pegar(p.categoria ?? null).podios.push(p);
  for (const p of c.provas) pegar("PROVAS").provas.push(p);
  const ordem = (k: Categoria | null) => (k === null ? 99 : CATEGORIAS.findIndex((x) => x.valor === k));
  return [...mapa.values()].sort((a, b) => ordem(a.categoria) - ordem(b.categoria));
}

// Corpo do boletim, igual na prévia do coordenador e na página pública (RN215: só nomes de equipes).
export function BoletimConteudo({ c }: { c: ConteudoBoletim }) {
  const r = c.resumo;
  const grupos = agrupar(c);
  const separar = grupos.length > 1;
  const vazio = c.resultados.length === 0 && c.provas.length === 0;

  return (
    <article className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold">{c.titulo}</h1>
        <p className="text-sm text-muted-foreground">
          {c.dia ? `Resultados de ${diaCurto(c.dia)}` : "Resultados de todo o evento"}
          {c.geradoEm ? ` · gerado em ${new Date(c.geradoEm).toLocaleString("pt-BR", { timeZone: "America/Bahia" })}` : ""}
        </p>
      </header>

      <section className="space-y-1">
        <h2 className="text-lg font-semibold">Resumo</h2>
        <p className="text-sm">
          {r.realizados} {r.realizados === 1 ? "disputa realizada" : "disputas realizadas"}
          {r.wo > 0 ? `, ${r.wo} por W.O.` : ""}
          {r.anulados > 0 ? `, ${r.anulados} anulado(s)` : ""}
          {r.semResultado > 0 ? `, ${r.semResultado} ainda sem resultado` : ""}
          {r.provas ? `; ${r.provas} prova(s) com marcas` : ""}.
        </p>
      </section>

      {vazio && <p className="text-sm">Nenhum resultado registrado.</p>}

      {grupos.map((g) => {
        const titulo = g.categoria ? CATEGORIAS.find((x) => x.valor === g.categoria)?.rotulo : null;
        const mente = g.categoria === "MENTE";
        return (
          <div key={g.categoria ?? "geral"} className="space-y-6">
            {separar && <h2 className="border-b-2 pb-1 text-lg font-semibold">{titulo ?? "Outros"}</h2>}

            {g.resultados.length > 0 && (
              <section className="space-y-4">
                <h3 className="text-base font-semibold">Resultados</h3>
                {g.resultados.map((t) => (
                  <div key={`${t.modalidade}-${t.torneio}`} className="space-y-1">
                    <p className="border-b text-sm font-semibold">{t.modalidade} · {t.torneio}</p>
                    <ul className="text-sm">
                      {t.jogos.map((j, i) => (
                        <li key={i} className="grid gap-x-3 border-b py-1 sm:grid-cols-[4rem_1fr_auto]">
                          <span className="text-muted-foreground">{j.hora}</span>
                          <span>
                            {j.fase ? <span className="text-muted-foreground">{j.fase} · </span> : null}
                            {j.equipeA} × {j.equipeB}
                          </span>
                          <span className="font-medium">
                            {j.principal}
                            {j.detalhe ? <span className="font-normal text-muted-foreground"> ({j.detalhe})</span> : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
            )}

            {g.provas.length > 0 && (
              <section className="space-y-4">
                <h3 className="text-base font-semibold">Provas</h3>
                {g.provas.map((p) => (
                  <div key={`${p.modalidade}-${p.torneio}`} className="space-y-1">
                    <p className="border-b text-sm font-semibold">
                      {p.modalidade} · {p.torneio}
                      {p.horario ? <span className="font-normal text-muted-foreground"> · {p.horario}</span> : null}
                      {p.local ? <span className="font-normal text-muted-foreground"> · {p.local}</span> : null}
                    </p>
                    <ul className="text-sm">
                      {p.linhas.map((l) => (
                        <li key={l.posicao + l.nome} className="grid gap-x-3 border-b py-1 sm:grid-cols-[3rem_1fr_auto]">
                          <span className="text-muted-foreground">{l.posicao}º</span>
                          <span>
                            {l.nome} <span className="text-muted-foreground">({l.delegacao})</span>
                          </span>
                          <span className="font-medium">{l.marca}</span>
                        </li>
                      ))}
                    </ul>
                    {p.semMarca.length > 0 && <p className="text-xs text-muted-foreground">Sem marca: {p.semMarca.join(", ")}.</p>}
                    {p.pendentes > 0 && <p className="text-xs text-muted-foreground">{p.pendentes} participante(s) ainda sem marca.</p>}
                  </div>
                ))}
              </section>
            )}

            {g.tabelas.length > 0 && (
              <section className="space-y-4">
                <h3 className="text-base font-semibold">Classificação</h3>
                {g.tabelas.map((t, i) => {
                  const porEquipes = t.linhas[0]?.tabA !== undefined;
                  return (
                  <div key={i} className="space-y-1">
                    <p className="text-sm font-semibold">
                      {t.modalidade} · {t.torneio}
                      {t.grupo ? ` · ${t.grupo}` : ""}
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[26rem] text-sm">
                        <thead>
                          <tr className="border-b text-left text-muted-foreground">
                            <th className="pr-2">#</th><th className="pr-2">{mente && !porEquipes ? "Jogador(a)" : "Equipe"}</th><th className="pr-2">P</th><th className="pr-2">J</th>
                            <th className="pr-2">V</th><th className="pr-2">E</th><th className="pr-2">D</th>
                            {!mente && (<><th className="pr-2">+</th><th className="pr-2">-</th><th className="pr-2">Saldo</th></>)}
                            {porEquipes && (<><th className="pr-2" title="Pontos de tabuleiro a favor">Tab. +</th><th className="pr-2" title="Pontos de tabuleiro contra">Tab. -</th></>)}
                          </tr>
                        </thead>
                        <tbody>
                          {t.linhas.map((l) => (
                            <tr key={l.pos + l.equipe} className="border-b">
                              <td className="pr-2">{l.pos}º</td><td className="pr-2">{l.equipe}</td><td className="pr-2">{l.p}</td>
                              <td className="pr-2">{l.j}</td><td className="pr-2">{l.v}</td><td className="pr-2">{l.e}</td>
                              <td className="pr-2">{l.d}</td>
                              {!mente && (<><td className="pr-2">{l.pro}</td><td className="pr-2">{l.contra}</td><td className="pr-2">{l.saldo}</td></>)}
                              {porEquipes && (<><td className="pr-2">{l.tabA}</td><td className="pr-2">{l.tabC}</td></>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  );
                })}
              </section>
            )}

            {g.podios.length > 0 && (
              <section className="space-y-4">
                <h3 className="text-base font-semibold">Pódio</h3>
                {g.podios.map((p, i) => (
                  <div key={i} className="space-y-1">
                    <p className="text-sm font-semibold">{p.modalidade} · {p.torneio}</p>
                    <ol className="space-y-0.5 text-sm">
                      {p.colocacoes.map((x, k) => (
                        <li key={k}>
                          <span aria-hidden>{MEDALHA[x.posicao]} </span>
                          <span className="text-muted-foreground">{x.posicao}º </span>
                          <span className="font-medium">{x.equipe}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </section>
            )}
          </div>
        );
      })}
    </article>
  );
}
