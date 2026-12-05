import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirPerfil } from "@/modules/usuarios/sessao";
import { registrarPesagemEquipe } from "@/modules/pesagem/acoes-equipes";
import { atletasComDireito } from "@/modules/pesagem/tolerancia-db";
import { categoriasDoJson } from "@/modules/torneios/judo-equipes";
import { FormPesagemEquipe } from "@/components/form-pesagem-equipe";

export const instant = false;

// RN313-RN314: pesagem oficial dos atletas das equipes de luta (judô por equipes).
export default async function PesagemDasEquipes({ params }: { params: Promise<{ eventoId: string }> }) {
  await exigirPerfil("STAFF");
  const eventoId = Number((await params).eventoId);
  if (!Number.isInteger(eventoId)) notFound();

  const evento = await prisma.evento.findUnique({
    where: { id: eventoId },
    select: {
      nome: true,
      modalidades: {
        where: { formatoPlacar: "LUTA", tipo: "COLETIVA" },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          maeId: true,
          torneios: { select: { naipe: true, categoriasEquipe: true, toleranciaPesoKg: true } },
          equipes: {
            orderBy: { nome: "asc" },
            select: {
              id: true,
              nome: true,
              naipe: true,
              delegacao: { select: { nome: true } },
              atletas: {
                select: { atletaId: true, tabuleiro: true, pesoKg: true, pesoConfirmado: true, toleranciaKg: true, atleta: { select: { nome: true } } },
              },
            },
          },
        },
      },
    },
  });
  if (!evento) notFound();

  const comDireito = new Map<number, Set<number>>();
  for (const m of evento.modalidades) {
    const ids = m.equipes.flatMap((e) => e.atletas.map((a) => a.atletaId));
    comDireito.set(m.id, await atletasComDireito(eventoId, m.maeId, ids));
  }

  return (
    <main className="space-y-8 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Pesagem das equipes — {evento.nome}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Pese os atletas escalados de cada equipe. Se o peso oficial não couber na categoria da escalação, o atleta vai para a
          categoria imediatamente acima (ou abaixo), se ela estiver livre; senão fica sem escalação e o chefe de delegação reescala.
          Atletas que já pesaram no individual podem ter a tolerância definida pelo coordenador no torneio.
        </p>
        <Link href={`/staff/pesagem/${eventoId}`} className="text-sm underline">Voltar à pesagem do individual</Link>
      </div>

      {evento.modalidades.length === 0 && <p>Este evento não tem lutas por equipes.</p>}

      {evento.modalidades.map((m) => (
        <section key={m.id} className="max-w-3xl space-y-4">
          <h2 className="font-medium">{m.nome}</h2>
          {m.equipes.length === 0 && <p className="text-sm">Nenhuma equipe inscrita.</p>}
          {m.equipes.map((eq) => {
            const torneio = m.torneios.find((t) => (!t.naipe || t.naipe === eq.naipe) && categoriasDoJson(t.categoriasEquipe).length > 0);
            const cats = torneio ? categoriasDoJson(torneio.categoriasEquipe) : [];
            const tol = torneio?.toleranciaPesoKg != null ? Number(torneio.toleranciaPesoKg) : 0;
            const atletas = [...eq.atletas].sort((a, b) => (a.tabuleiro ?? 999) - (b.tabuleiro ?? 999) || a.atleta.nome.localeCompare(b.atleta.nome));
            return (
              <div key={eq.id} className="space-y-3 rounded-lg border p-4">
                <p className="text-sm font-medium">
                  {eq.nome} <span className="font-normal text-muted-foreground">· {eq.delegacao.nome} · {eq.naipe === "FEMININO" ? "Feminino" : "Masculino"}</span>
                </p>
                {cats.length === 0 && <p className="text-sm text-muted-foreground">O torneio ainda não tem categorias do confronto.</p>}
                {cats.length > 0 && atletas.length === 0 && <p className="text-sm text-muted-foreground">Equipe sem atletas.</p>}
                {cats.length > 0 && (
                  <ul className="space-y-3">
                    {atletas.map((a) => {
                      const direito = comDireito.get(m.id)?.has(a.atletaId) ?? false;
                      return (
                        <li key={a.atletaId} className="space-y-2 border-t pt-3 text-sm">
                          <p>
                            <span className="font-medium">{a.atleta.nome}</span>
                            {a.pesoConfirmado && <span className="ml-2 text-green-700">pesagem confirmada</span>}
                          </p>
                          <p className="text-muted-foreground">
                            Categoria: {a.tabuleiro ? cats[a.tabuleiro - 1].nome : "sem escalação"}
                            {a.pesoKg ? ` · ${a.pesoConfirmado ? "oficial" : "informado"}: ${String(Number(a.pesoKg)).replace(".", ",")} kg` : ""}
                            {a.toleranciaKg ? ` · tolerância aplicada: ${String(Number(a.toleranciaKg)).replace(".", ",")} kg` : ""}
                            {tol > 0 && direito ? ` · tem direito à tolerância de ${String(tol).replace(".", ",")} kg (pesou no individual)` : ""}
                          </p>
                          <FormPesagemEquipe
                            acao={registrarPesagemEquipe.bind(null, eq.id, a.atletaId)}
                            peso={a.pesoKg ? String(Number(a.pesoKg)) : ""}
                            confirmado={a.pesoConfirmado}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </main>
  );
}
