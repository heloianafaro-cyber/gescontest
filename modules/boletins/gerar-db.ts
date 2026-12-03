import { prisma } from "@/lib/prisma";
import { jogosDoEvento } from "@/modules/publico/consultas";
import { chaveDia, horaBahia, textoResultado } from "@/modules/publico/formato";
import { podioDoTorneio } from "@/modules/publico/podio-db";
import { tabelasDoTorneio } from "@/modules/torneios/classificacao-db";
import { marcasDoTorneio } from "@/modules/publico/marcas-db";
import { provasAgendadas } from "@/modules/publico/provas-db";
import { pontosTexto } from "@/modules/torneios/exibicao";
import type { Categoria } from "@/modules/torneios/categorias";
import { nomeDoBoletim, resumoDeJogos, type ConteudoBoletim, type PodioBol, type ProvaBol, type ResultadosBol, type TabelaBol } from "./conteudo";

// Monta o boletim de um dia (ou o final, com dia = null). Só nomes de equipes (RN215).
export async function montarConteudo(eventoId: number, eventoNome: string, dia: string | null): Promise<ConteudoBoletim> {
  const todos = (await jogosDoEvento(eventoId)).filter((j) => j.resultado.status !== "CANCELADA");
  const jogos = dia ? todos.filter((j) => j.dataHora && chaveDia(j.dataHora) === dia) : todos;

  // Resultados: só jogos com resultado, por modalidade e torneio.
  const porTorneio = new Map<number, ResultadosBol & { id: number }>();
  for (const j of jogos) {
    if (j.resultado.status !== "ENCERRADA" && j.resultado.status !== "WO") continue;
    const r = porTorneio.get(j.torneioId) ?? { id: j.torneioId, modalidade: j.modalidade, torneio: j.torneio, categoria: j.categoria, jogos: [] };
    const t = textoResultado(j.resultado);
    r.jogos.push({
      hora: j.dataHora ? horaBahia(j.dataHora) : "",
      local: j.local,
      fase: j.fase,
      equipeA: j.equipeA,
      equipeB: j.equipeB,
      principal: t.principal,
      detalhe: t.detalhe,
    });
    porTorneio.set(j.torneioId, r);
  }
  const resultados = [...porTorneio.values()]
    .sort((a, b) => a.modalidade.localeCompare(b.modalidade, "pt-BR") || a.torneio.localeCompare(b.torneio, "pt-BR"))
    .map(({ id: _id, ...r }) => r);

  // Classificação e pódio dos torneios que tiveram jogos no dia (todos, no final).
  const torneiosEnvolvidos = new Map<number, { modalidade: string; torneio: string; categoria: Categoria }>();
  for (const j of jogos) torneiosEnvolvidos.set(j.torneioId, { modalidade: j.modalidade, torneio: j.torneio, categoria: j.categoria });

  const tabelas: TabelaBol[] = [];
  const podios: PodioBol[] = [];
  const ordenados = [...torneiosEnvolvidos.entries()].sort(
    (a, b) => a[1].modalidade.localeCompare(b[1].modalidade, "pt-BR") || a[1].torneio.localeCompare(b[1].torneio, "pt-BR")
  );
  for (const [torneioId, nomes] of ordenados) {
    const dados = await tabelasDoTorneio(prisma, torneioId);
    if (dados) {
      for (const tab of dados.tabelas) {
        tabelas.push({
          ...nomes,
          grupo: tab.grupo !== null ? `Grupo ${String.fromCharCode(64 + tab.grupo)}` : null,
          linhas: tab.linhas.map((l) => ({
            pos: l.posicao,
            equipe: dados.nomes.get(l.equipeId) ?? "—",
            p: nomes.categoria === "MENTE" ? pontosTexto(l.pontos, "MENTE") : l.pontos,
            j: l.jogos,
            v: l.vitorias,
            e: l.empates,
            d: l.derrotas,
            pro: l.pro,
            contra: l.contra,
            saldo: l.saldo,
            // RN296: xadrez por equipes mostra também os pontos de tabuleiro (a favor e contra).
            ...(dados.torneio.tabuleiros != null && nomes.categoria === "MENTE"
              ? { tabA: pontosTexto(l.pro, "MENTE"), tabC: pontosTexto(l.contra, "MENTE") }
              : {}),
          })),
        });
      }
    }
    const podio = await podioDoTorneio(torneioId);
    if (podio?.completo) {
      podios.push({
        ...nomes,
        colocacoes: podio.colocacoes.map((c) => ({ posicao: c.posicao, equipe: podio.nomes.get(c.equipeId) ?? "—" })),
      });
    }
  }

  // RN288: provas de marca. No boletim do dia entram as provas com janela naquele dia; no final, todas as que têm marcas.
  const agendadas = await provasAgendadas({ eventoId });
  const janela = new Map(agendadas.map((p) => [p.torneioId, p]));
  const torneiosMarca = await prisma.torneio.findMany({
    where: { modalidade: { eventoId, formatoPlacar: "MARCA" } },
    select: { id: true, nome: true, modalidade: { select: { nome: true, mae: { select: { nome: true } } } } },
  });
  const provas: ProvaBol[] = [];
  const ordenadasProvas = torneiosMarca
    .map((t) => ({ id: t.id, torneio: t.nome, modalidade: t.modalidade.mae ? `${t.modalidade.mae.nome} — ${t.modalidade.nome}` : t.modalidade.nome }))
    .sort((a, b) => a.modalidade.localeCompare(b.modalidade, "pt-BR") || a.torneio.localeCompare(b.torneio, "pt-BR"));
  for (const t of ordenadasProvas) {
    const jan = janela.get(t.id);
    if (dia && (!jan || chaveDia(jan.inicio) !== dia)) continue;
    const m = await marcasDoTorneio(t.id);
    if (!m || m.linhas.length === 0) continue;
    provas.push({
      modalidade: t.modalidade,
      torneio: t.torneio,
      horario: jan ? `${horaBahia(jan.inicio)}–${horaBahia(jan.fim)}` : null,
      local: jan?.local ?? null,
      linhas: m.linhas.map((l) => ({ posicao: l.posicao, nome: l.nome, delegacao: l.delegacao, marca: l.marca })),
      semMarca: m.semMarca.map((x) => x.nome),
      pendentes: m.pendentes,
    });
    const podio = await podioDoTorneio(t.id);
    if (podio?.completo) {
      podios.push({
        modalidade: t.modalidade,
        torneio: t.torneio,
        categoria: "PROVAS",
        colocacoes: podio.colocacoes.map((c) => ({ posicao: c.posicao, equipe: podio.nomes.get(c.equipeId) ?? "—" })),
      });
    }
  }

  return {
    titulo: nomeDoBoletim(eventoNome, dia),
    dia,
    geradoEm: new Date().toISOString(),
    resumo: { ...resumoDeJogos(jogos.map((j) => ({ status: j.resultado.status }))), provas: provas.length },
    resultados,
    tabelas,
    podios,
    provas,
  };
}
