import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";

export const instant = false;

export default async function AgendaDoEvento({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; erro?: string }>;
}) {
  const eventoId = Number((await params).id);
  if (!Number.isInteger(eventoId)) notFound();
  const aviso = await searchParams;
  const { evento } = await exigirCoordenadorDoEvento(eventoId);

  return (
    <main className="space-y-6 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Agendamento — {evento.nome}</h1>
        <Link href={`/coordenador/eventos/${eventoId}/editar`} className="text-sm underline">Voltar ao evento</Link>
      </div>

      <section className="max-w-3xl space-y-2">
        <h2 className="font-medium">Passo a passo</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>
            <Link href={`/coordenador/eventos/${eventoId}/locais`} className="underline">Locais</Link>: onde os jogos e provas acontecem.
          </li>
          <li>
            <Link href={`/coordenador/eventos/${eventoId}/periodos`} className="underline">Períodos de competições</Link>: dias e horários em que há competições.
          </li>
          <li>
            <Link href={`/coordenador/eventos/${eventoId}/agenda/configuracao`} className="underline">Configuração por modalidade</Link>: descanso e locais de cada modalidade.
          </li>
          <li>
            <Link href={`/coordenador/eventos/${eventoId}/agenda/distribuir`} className="underline">Distribuir jogos automaticamente</Link>, com prévia.
          </li>
          <li>
            <Link href={`/coordenador/eventos/${eventoId}/agenda/jogos`} className="underline">Agenda de Competições</Link>: ver e ajustar horários à mão.
          </li>
          <li>
            <Link href={`/coordenador/eventos/${eventoId}/modalidades`} className="underline">Horário das provas de marca</Link>: em cada prova, na página Marcas.
          </li>
          <li>
            <Link href={`/agenda/${eventoId}`} className="underline">Links para Google Agenda e Outlook</Link> (página pública).
          </li>
        </ol>
      </section>

      {aviso.ok && <p className="text-sm text-green-700">{aviso.ok}</p>}
      {aviso.erro && <p className="text-sm text-red-600">{aviso.erro}</p>}

      <p className="max-w-3xl border-t pt-4 text-xs text-muted-foreground">
        Antes de distribuir os jogos, salve a configuração por modalidade (passo 3).
      </p>
    </main>
  );
}
