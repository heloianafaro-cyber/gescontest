import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { salvarMarcas } from "@/modules/torneios/acoes-marcas";
import { salvarBaterias, sortearBaterias } from "@/modules/torneios/acoes-baterias";
import { limparJanela, salvarJanela } from "@/modules/torneios/acoes-janela";
import { diasDoEvento, paraCampoBahia } from "@/modules/agenda/conferir";
import { rotuloDia } from "@/modules/publico/formato";
import { FormMarcas } from "@/components/form-marcas";
import { Button } from "@/components/ui/button";
import { VoltarEvento } from "@/components/voltar-evento";

export const instant = false;

// Provas de marca: baterias e raias (RN267-RN270) e lançamento das marcas (RN259-RN262).
export default async function ProvasDoTorneio({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; modalidadeId: string; torneioId: string }>;
  searchParams: Promise<{ erro?: string; ok?: string }>;
}) {
  const { id, modalidadeId, torneioId } = await params;
  const { erro, ok } = await searchParams;
  const eventoId = Number(id);
  const idModalidade = Number(modalidadeId);
  const idTorneio = Number(torneioId);
  if (![eventoId, idModalidade, idTorneio].every(Number.isInteger)) notFound();
  await exigirCoordenadorDoEvento(eventoId);

  const t = await prisma.torneio.findFirst({
    where: { id: idTorneio, modalidadeId: idModalidade, modalidade: { eventoId, formatoPlacar: "MARCA" } },
    select: {
      nome: true,
      raias: true,
      sorteioEm: true,
      janelaInicio: true,
      janelaFim: true,
      janelaLocalId: true,
      modalidade: { select: { nome: true, marcaMenorMelhor: true, evento: { select: { dataInicio: true, dataFim: true, locais: { orderBy: { nome: "asc" }, select: { id: true, nome: true } } } } } },
      participantes: {
        select: { equipeId: true, marca: true, semMarca: true, bateria: true, raia: true, equipe: { select: { nome: true, delegacao: { select: { nome: true } } } } },
      },
    },
  });
  if (!t) notFound();

  const evento = t.modalidade.evento;
  const dias = diasDoEvento(evento.dataInicio, evento.dataFim);
  // Campos atuais da janela, na hora da Bahia ("2026-12-01T08:30").
  const iniAtual = t.janelaInicio ? paraCampoBahia(Math.floor(t.janelaInicio.getTime() / 60000)) : null;
  const fimAtual = t.janelaFim ? paraCampoBahia(Math.floor(t.janelaFim.getTime() / 60000)) : null;
  const diaAtual = iniAtual ? iniAtual.slice(0, 10) : "";
  const volta = `/coordenador/eventos/${eventoId}/modalidades/${idModalidade}/torneios/${idTorneio}/marcas`;
  const participantes = t.participantes.map((p) => ({
    equipeId: p.equipeId,
    nome: p.equipe.nome,
    delegacao: p.equipe.delegacao.nome,
    marca: p.marca,
    semMarca: p.semMarca,
    bateria: p.bateria,
    raia: p.raia,
  }));
  const semBateria = participantes.filter((p) => p.bateria === null).length;
  const temMarcas = participantes.some((p) => p.marca !== null || p.semMarca);
  const ordem = [...participantes].sort(
    (a, b) => (a.bateria ?? 9999) - (b.bateria ?? 9999) || (a.raia ?? 9999) - (b.raia ?? 9999) || a.nome.localeCompare(b.nome, "pt-BR")
  );

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <VoltarEvento eventoId={eventoId} />
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Provas · {t.modalidade.nome} · {t.nome}</h1>
        <Link href={`/coordenador/eventos/${eventoId}/modalidades/${idModalidade}/torneios`} className="text-sm underline">Voltar aos torneios</Link>
      </div>
      {erro && <p className="rounded border border-red-300 p-2 text-sm text-red-700">{erro}</p>}
      {ok && <p className="rounded border p-2 text-sm">{ok === "1" ? "Marcas salvas." : ok}</p>}

      <section className="space-y-3">
        <h2 className="font-medium">Horário da prova</h2>
        <p className="text-sm text-muted-foreground">
          O horário vale para o torneio inteiro (todas as baterias dentro dele), não bateria por bateria. Aparece na agenda pública, nos calendários (.ics) e nos jogos do dia.
        </p>
        <form action={salvarJanela.bind(null, eventoId, idModalidade, idTorneio, volta)} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Dia
            <select name="dia" required defaultValue={diaAtual} className="ml-2 rounded border px-2 py-1">
              <option value="" disabled>Escolha...</option>
              {dias.map((d) => (
                <option key={d} value={d}>{rotuloDia(d)}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Início
            <input name="horaInicio" type="time" required defaultValue={iniAtual?.slice(11, 16) ?? ""} className="ml-2 rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            Fim
            <input name="horaFim" type="time" required defaultValue={fimAtual?.slice(11, 16) ?? ""} className="ml-2 rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            Local
            <select name="localId" defaultValue={t.janelaLocalId ?? ""} className="ml-2 rounded border px-2 py-1">
              <option value="">Sem local</option>
              {evento.locais.map((l) => (
                <option key={l.id} value={l.id}>{l.nome}</option>
              ))}
            </select>
          </label>
          <Button type="submit">Salvar horário</Button>
        </form>
        {t.janelaInicio && (
          <form action={limparJanela.bind(null, eventoId, idModalidade, idTorneio, volta)}>
            <Button type="submit" variant="outline" size="sm">Remover horário</Button>
          </form>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Baterias e raias</h2>
        <p className="text-sm text-muted-foreground">
          Informe quantas raias (ou posições simultâneas) a prova tem. O sistema separa as baterias em tamanhos parecidos e sorteia a raia de cada um. Deixe vazio se a prova não usa raias (um salto, por exemplo): fica uma bateria só.
          {t.raias ? ` Raias configuradas: ${t.raias}.` : ""}
        </p>
        <form action={sortearBaterias.bind(null, eventoId, idModalidade, idTorneio, volta)} className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            Número de raias
            <input name="raias" type="number" min={1} max={100} defaultValue={t.raias ?? ""} className="ml-2 w-24 rounded border px-2 py-1" />
          </label>
          <Button type="submit">{t.sorteioEm ? "Sortear de novo" : "Sortear baterias"}</Button>
        </form>
        {temMarcas && <p className="text-xs text-muted-foreground">Já há marcas lançadas: para sortear de novo, apague as marcas; ou ajuste à mão abaixo.</p>}
        {semBateria > 0 && t.sorteioEm && (
          <p className="text-sm text-amber-700">{semBateria} participante(s) sem bateria (inscrição depois do sorteio). Coloque-os à mão abaixo.</p>
        )}

        {participantes.length > 0 && (
          <form action={salvarBaterias.bind(null, eventoId, idModalidade, idTorneio, volta)} className="space-y-2">
            <h3 className="text-sm font-medium">Ajuste manual</h3>
            <ul className="space-y-1">
              {ordem.map((p) => (
                <li key={p.equipeId} className="flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm">
                  <span className="min-w-40 flex-1">
                    {p.nome} <span className="text-xs text-muted-foreground">({p.delegacao})</span>
                  </span>
                  <label className="text-xs">
                    Bateria
                    <input name={`bateria_${p.equipeId}`} type="number" min={1} defaultValue={p.bateria ?? ""} className="ml-1 w-16 rounded border px-2 py-1 text-sm" />
                  </label>
                  <label className="text-xs">
                    Raia
                    <input name={`raia_${p.equipeId}`} type="number" min={1} defaultValue={p.raia ?? ""} className="ml-1 w-16 rounded border px-2 py-1 text-sm" />
                  </label>
                </li>
              ))}
            </ul>
            <Button type="submit" variant="outline">Salvar baterias</Button>
          </form>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Marcas</h2>
        <FormMarcas
          menorMelhor={t.modalidade.marcaMenorMelhor ?? false}
          action={salvarMarcas.bind(null, eventoId, idTorneio, volta)}
          participantes={participantes}
        />
      </section>
    </main>
  );
}
