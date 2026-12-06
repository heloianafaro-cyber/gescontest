import Link from "next/link";
import { notFound } from "next/navigation";
import type { EstadoForm } from "@/modules/eventos/acoes";
import { carregarJogo, FORMAS_LUTA } from "@/modules/torneios/avanco";
import { FormResultado } from "@/components/form-resultado";
import { termos } from "@/modules/torneios/exibicao";
import { prisma } from "@/lib/prisma";
import { categoriasDoJson } from "@/modules/torneios/judo-equipes";
import { corDoCombate } from "@/modules/torneios/judogi-db";
import { rotuloCor } from "@/modules/torneios/judogi";

type Props = {
  disputaId: number;
  eventoId: number;
  papel: "COORDENADOR" | "STAFF";
  voltar: string;
  acao: (estado: EstadoForm, formData: FormData) => Promise<EstadoForm>;
};

const rotuloStatus: Record<string, string> = {
  AGENDADA: "Agendada",
  EM_ANDAMENTO: "Em andamento",
  ENCERRADA: "Encerrada",
  WO: "W.O.",
  CANCELADA: "Cancelada (série decidida)",
  ANULADA: "Anulada",
};

// Tela de registro do resultado de um jogo, usada pelo coordenador e pelo Staff.
export async function PaginaResultado({ disputaId, eventoId, papel, voltar, acao }: Props) {
  const d = await carregarJogo(disputaId);
  if (!d || !d.partida) notFound();
  const modalidade = d.torneio.modalidade;
  if (modalidade.eventoId !== eventoId) notFound();
  const p = d.partida;
  const t = d.torneio;

  const mataMata =
    t.sistemaDisputa === "ELIMINATORIO" || (t.sistemaDisputa === "MISTO" && !(d.fase ?? "").startsWith("Grupo"));

  // Valores já gravados, para corrigir.
  const inicial: Record<string, string> = {};
  if (p.placarA !== null) inicial.placarA = String(p.placarA);
  if (p.placarB !== null) inicial.placarB = String(p.placarB);
  if (p.penaltisA !== null) inicial.penaltisA = String(p.penaltisA);
  if (p.penaltisB !== null) inicial.penaltisB = String(p.penaltisB);
  if (p.decididoPor === "PRORROGACAO") inicial.prorrogacao = "on";
  if (p.decididoPor === "GOLDEN_SCORE" && modalidade.formatoPlacar === "LUTA") inicial.goldenLuta = "on";
  if (modalidade.formatoPlacar === "LUTA") {
    if (p.vencedorId) inicial.vencedorLuta = p.vencedorId === p.equipeAId ? "A" : "B";
    if (p.formaVitoria && p.formaVitoria !== "WO") inicial.forma = p.formaVitoria;
  }
  if (p.decididoPor === "PENALTIS" || p.decididoPor === "MANUAL") {
    if (p.vencedorId) inicial.vencedorDesempate = p.vencedorId === p.equipeAId ? "A" : "B";
  }
  p.sets.forEach((s) => {
    inicial[`set${s.numero}A`] = String(s.pontosA);
    inicial[`set${s.numero}B`] = String(s.pontosB);
  });
  if (d.motivoAnulacao) inicial.motivo = d.motivoAnulacao;

  // Xadrez por equipes (RN294-RN296): atletas de cada equipe e escalação padrão (ou o que já foi gravado).
  const porEquipes = modalidade.formatoPlacar === "MENTE" && t.tabuleiros != null && t.tabuleiros >= 2;
  let atletasA: { id: number; nome: string }[] = [];
  let atletasB: { id: number; nome: string }[] = [];
  if (porEquipes && p.equipeAId && p.equipeBId) {
    const doLado = async (equipeId: number) =>
      (
        await prisma.equipeAtleta.findMany({
          where: { equipeId },
          select: { atletaId: true, tabuleiro: true, atleta: { select: { nome: true } } },
        })
      ).sort((x, y) => (x.tabuleiro ?? 999) - (y.tabuleiro ?? 999) || x.atleta.nome.localeCompare(y.atleta.nome));
    const [la, lb] = await Promise.all([doLado(p.equipeAId), doLado(p.equipeBId)]);
    atletasA = la.map((x) => ({ id: x.atletaId, nome: x.atleta.nome }));
    atletasB = lb.map((x) => ({ id: x.atletaId, nome: x.atleta.nome }));
    const salvos = new Map(p.tabuleiros.map((x) => [x.tabuleiro, x]));
    for (let n = 1; n <= (t.tabuleiros as number); n++) {
      const sv = salvos.get(n);
      const ea = sv ? sv.atletaAId : (la.find((x) => x.tabuleiro === n)?.atletaId ?? null);
      const eb = sv ? sv.atletaBId : (lb.find((x) => x.tabuleiro === n)?.atletaId ?? null);
      if (ea) inicial[`tab${n}A`] = String(ea);
      if (eb) inicial[`tab${n}B`] = String(eb);
      if (sv?.resultado) inicial[`tab${n}Res`] = sv.resultado;
    }
  }

  // RN307-RN309: luta por equipes (judô etc.): um combate por categoria de peso, escalação padrão do chefe.
  const catsLuta = modalidade.formatoPlacar === "LUTA" ? categoriasDoJson(t.categoriasEquipe) : [];
  const lutaEquipes = catsLuta.length > 0;
  if (lutaEquipes && p.equipeAId && p.equipeBId) {
    const doLado = async (equipeId: number) =>
      (
        await prisma.equipeAtleta.findMany({
          where: { equipeId },
          select: { atletaId: true, tabuleiro: true, pesoKg: true, atleta: { select: { nome: true } } },
        })
      ).sort((x, y) => (x.tabuleiro ?? 999) - (y.tabuleiro ?? 999) || x.atleta.nome.localeCompare(y.atleta.nome));
    const [la, lb] = await Promise.all([doLado(p.equipeAId), doLado(p.equipeBId)]);
    const rotulo = (x: (typeof la)[number]) => `${x.atleta.nome}${x.pesoKg != null ? ` (${String(Number(x.pesoKg)).replace(".", ",")} kg)` : ""}`;
    atletasA = la.map((x) => ({ id: x.atletaId, nome: rotulo(x) }));
    atletasB = lb.map((x) => ({ id: x.atletaId, nome: rotulo(x) }));
    const salvos = new Map(p.tabuleiros.map((x) => [x.tabuleiro, x]));
    const jaGravado = salvos.size > 0;
    for (let n = 1; n <= catsLuta.length; n++) {
      const sv = salvos.get(n);
      const ea = jaGravado ? (sv?.atletaAId ?? null) : (la.find((x) => x.tabuleiro === n)?.atletaId ?? null);
      const eb = jaGravado ? (sv?.atletaBId ?? null) : (lb.find((x) => x.tabuleiro === n)?.atletaId ?? null);
      if (ea) inicial[`tab${n}A`] = String(ea);
      if (eb) inicial[`tab${n}B`] = String(eb);
      if (sv?.resultado) inicial[`tab${n}Res`] = sv.resultado;
      if (sv?.forma && sv.forma !== "WO") inicial[`tab${n}Forma`] = sv.forma;
      if (sv?.goldenScore) inicial[`tab${n}Golden`] = "on";
    }
    if (p.decididoPor === "GOLDEN_SCORE" && p.vencedorId) {
      inicial.goldenRes = p.vencedorId === p.equipeAId ? "A" : "B";
      if (p.formaVitoria) inicial.goldenForma = p.formaVitoria;
    }
  }

  // RN310: cor do judogi sorteada quando os dois lados já estão definidos.
  const judogi = modalidade.formatoPlacar === "LUTA" && p.equipeAId && p.equipeBId ? await corDoCombate(d.id) : null;

  const equipesDefinidas = p.equipeA && p.equipeB;
  const tm = termos(modalidade.formatoPlacar);

  return (
    <main className="space-y-4 p-8">
      <Link href={voltar} className="text-sm underline">Voltar aos {tm.jogos}</Link>
      <div>
        <h1 className="text-xl font-semibold">
          {t.nome} · {d.fase ?? tm.Jogo}
          {d.serie ? ` · ${tm.jogo} ${d.jogoNaSerie} da série` : ""}
        </h1>
        <p className="text-sm text-muted-foreground">
          {rotuloStatus[d.status] ?? d.status}
          {d.motivoAnulacao ? ` — motivo: ${d.motivoAnulacao}` : ""}
        </p>
        {judogi && (
          <p className="text-sm">
            Judogi: <strong>{p.equipeA?.nome ?? "A"}</strong> de {rotuloCor(judogi.a)} · <strong>{p.equipeB?.nome ?? "B"}</strong> de {rotuloCor(judogi.b)}
          </p>
        )}
      </div>

      {!equipesDefinidas && (
        <p className="text-sm">As equipes deste {tm.jogo} ainda não estão definidas (dependem de {tm.jogos} anteriores).</p>
      )}

      {equipesDefinidas && d.status === "CANCELADA" && (
        <p className="text-sm">Este {tm.jogo} não será disputado: a série já foi decidida.</p>
      )}

      {equipesDefinidas && d.status !== "CANCELADA" && (
        <FormResultado
          acao={acao}
          equipeA={p.equipeA!.nome}
          equipeB={p.equipeB!.nome}
          formato={modalidade.formatoPlacar}
          mataMata={mataMata}
          setsParaVencer={t.setsParaVencer}
          desempate={modalidade.desempateMataMata}
          prorrogacaoMin={modalidade.prorrogacaoMin}
          formas={FORMAS_LUTA}
          status={d.status}
          podeAnular={papel === "COORDENADOR"}
          inicial={inicial}
          termo={tm.jogo}
          tabuleiros={porEquipes ? t.tabuleiros : null}
          atletasA={atletasA}
          atletasB={atletasB}
          categorias={lutaEquipes ? catsLuta.map((c) => c.nome) : undefined}
        />
      )}

      {papel === "COORDENADOR" && (d.status === "ENCERRADA" || d.status === "WO") && (
        <p className="max-w-lg text-xs text-muted-foreground">
          Ao corrigir, as vagas dos confrontos seguintes da chave são atualizadas. Se algum deles já tiver resultado, confira-o depois.
        </p>
      )}
    </main>
  );
}
