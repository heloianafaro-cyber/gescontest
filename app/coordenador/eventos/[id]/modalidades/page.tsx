import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirCoordenadorDoEvento } from "@/modules/eventos/acesso";
import { criarModalidade, excluirModalidade } from "@/modules/eventos/modalidades";
import { criarMae, editarMae, excluirMae } from "@/modules/eventos/modalidades-mae";
import { FormModalidade } from "@/components/form-modalidade";
import { FormMae } from "@/components/form-mae";
import { BotaoConfirmar } from "@/components/botao-confirmar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const instant = false;

const rotuloTipo: Record<string, string> = { INDIVIDUAL: "Individual", COLETIVA: "Em equipe" };
const rotuloPlacar: Record<string, string> = {
  CORRIDO: "Placar corrido",
  SETS: "Por sets",
  MARCA: "Por marca",
  LUTA: "Luta",
  MENTE: "Esportes da mente",
};

const estiloSelect =
  "h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-2";

type Item = {
  id: number;
  nome: string;
  tipo: string;
  minAtletas: number;
  maxAtletas: number;
  formatoPlacar: string | null;
  marcaMenorMelhor: boolean | null;
  _count: { equipes: number; torneios: number };
};

function Cartao({ eventoId, m }: { eventoId: number; m: Item }) {
  return (
    <li className="space-y-2 rounded-lg border p-4">
      <p className="font-medium">{m.nome}</p>
      <p className="text-sm">
        {rotuloTipo[m.tipo]} · {m.minAtletas} a {m.maxAtletas} atletas ·{" "}
        {m.formatoPlacar ? rotuloPlacar[m.formatoPlacar] : "Sem placar"}
        {m.formatoPlacar === "MARCA" && (m.marcaMenorMelhor ? " (menor é melhor)" : " (maior é melhor)")}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Link href={`/coordenador/eventos/${eventoId}/modalidades/${m.id}/torneios`} className="text-sm underline">
          Torneios ({m._count.torneios})
        </Link>
        <Link href={`/coordenador/eventos/${eventoId}/modalidades/${m.id}/editar`} className="text-sm underline">
          Editar
        </Link>
        <form action={excluirModalidade.bind(null, eventoId)}>
          <input type="hidden" name="modalidadeId" value={m.id} />
          <BotaoConfirmar
            mensagem={`Excluir "${m.nome}"? Isso apaga também ${m._count.torneios} torneio(s) e ${m._count.equipes} equipe(s) dela. Não dá para desfazer.`}
          >
            Excluir
          </BotaoConfirmar>
        </form>
      </div>
    </li>
  );
}

export default async function Modalidades({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const eventoId = Number(id);
  if (!Number.isInteger(eventoId)) notFound();

  const { evento } = await exigirCoordenadorDoEvento(eventoId);

  const [modalidades, maes] = await Promise.all([
    prisma.modalidade.findMany({
      where: { eventoId },
      orderBy: { nome: "asc" },
      include: { _count: { select: { equipes: true, torneios: true } } },
    }),
    prisma.modalidadeMae.findMany({ where: { eventoId }, orderBy: { nome: "asc" } }),
  ]);

  const simples = modalidades.filter((m) => !m.maeId);
  const editar = editarMae.bind(null, eventoId);
  const excluir = excluirMae.bind(null, eventoId);

  return (
    <main className="space-y-6 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Modalidades: {evento.nome}</h1>
        <div className="flex flex-wrap gap-4">
          <Link href={`/coordenador/eventos/${eventoId}/editar`} className="text-sm underline">
            Voltar ao evento
          </Link>
        </div>
        <p className="max-w-xl pt-2 text-sm text-muted-foreground">
          Uma <strong>modalidade simples</strong> é uma disputa só (Futsal, Vôlei, Xadrez). Uma{" "}
          <strong>modalidade com provas ou variações</strong> reúne várias disputas sob o mesmo nome (Natação com 50 m e
          100 m; Judô individual e por equipes; Tênis de mesa simples e duplas). Nela, os limites do evento contam uma
          vez por modalidade, e quem se inscreve vê o nome completo, como &quot;Xadrez · Feminino – em equipes&quot;.
        </p>
      </div>

      <div className="max-w-xl space-y-3">
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer font-medium">+ Modalidade simples</summary>
          <div className="space-y-3 pt-3">
            <p className="text-sm text-muted-foreground">Ex.: Futsal, Vôlei, Xadrez, Judô (só uma disputa).</p>
            <FormModalidade
              acao={criarModalidade.bind(null, eventoId)}
              rotuloBotao="Adicionar modalidade simples"
              rotuloNome="Nome da modalidade"
              dicaNome='Ex.: "Futsal masculino".'
            />
          </div>
        </details>
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer font-medium">+ Modalidade com provas ou variações</summary>
          <div className="space-y-3 pt-3">
            <p className="text-sm text-muted-foreground">
              Ex.: Natação, Atletismo, Judô (individual e por equipes), Tênis de mesa (simples e duplas). Crie a
              modalidade aqui e, depois, adicione as provas ou variações dentro dela.
            </p>
            <FormMae acao={criarMae.bind(null, eventoId)} />
          </div>
        </details>
      </div>

      {modalidades.length === 0 && maes.length === 0 && <p>Nenhuma modalidade cadastrada.</p>}

      {maes.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-medium">Modalidades com provas ou variações</h2>
          {maes.map((mae) => {
            const provas = modalidades.filter((m) => m.maeId === mae.id);
            return (
              <div key={mae.id} className="max-w-xl space-y-3 rounded-lg border bg-muted/20 p-4">
                <h3 className="font-medium">
                  {mae.nome}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    ({rotuloTipo[mae.tipo]} nos limites do evento)
                  </span>
                </h3>

                {provas.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma prova ou variação ainda. Adicione abaixo.</p>
                ) : (
                  <ul className="space-y-3">
                    {provas.map((m) => (
                      <Cartao key={m.id} eventoId={eventoId} m={m} />
                    ))}
                  </ul>
                )}

                <details className="rounded-lg border bg-background p-3">
                  <summary className="cursor-pointer text-sm font-medium">+ Adicionar prova ou variação</summary>
                  <div className="pt-3">
                    <FormModalidade
                      acao={criarModalidade.bind(null, eventoId)}
                      rotuloBotao="Adicionar"
                      maeFixa={{ id: mae.id, nome: mae.nome }}
                      rotuloNome="Nome da prova ou variação"
                      dicaNome={`Ex.: "${mae.nome} · 100 m livre" ou "${mae.nome} · Individual".`}
                    />
                  </div>
                </details>

                <details className="text-sm">
                  <summary className="cursor-pointer underline">Editar nome e tipo da modalidade</summary>
                  <div className="space-y-2 pt-2">
                    <form action={editar} className="flex flex-wrap gap-2">
                      <input type="hidden" name="maeId" value={mae.id} />
                      <Input name="nome" defaultValue={mae.nome} required className="w-48" />
                      <select name="tipo" defaultValue={mae.tipo} className={estiloSelect}>
                        <option value="INDIVIDUAL">Individual</option>
                        <option value="COLETIVA">Coletiva</option>
                      </select>
                      <Button type="submit" variant="outline">Salvar</Button>
                    </form>
                    {provas.length === 0 ? (
                      <form action={excluir}>
                        <input type="hidden" name="maeId" value={mae.id} />
                        <BotaoConfirmar mensagem={`Excluir a modalidade "${mae.nome}"?`}>Excluir modalidade</BotaoConfirmar>
                      </form>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Para excluir esta modalidade, mova ou exclua antes as provas e variações.
                      </p>
                    )}
                  </div>
                </details>
              </div>
            );
          })}
        </section>
      )}

      {simples.length > 0 && (
        <section className="max-w-xl space-y-3">
          <h2 className="font-medium">Modalidades simples</h2>
          <ul className="space-y-3">
            {simples.map((m) => (
              <Cartao key={m.id} eventoId={eventoId} m={m} />
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
