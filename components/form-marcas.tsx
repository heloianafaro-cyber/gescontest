import { Button } from "@/components/ui/button";
import { formatarMarca, rankearMarcas } from "@/modules/torneios/marcas";

export type ParticipanteMarca = {
  equipeId: number;
  nome: string;
  delegacao: string;
  marca: number | null;
  semMarca: boolean;
  bateria: number | null;
  raia: number | null;
};

// Lançamento das marcas de uma prova (RN259-RN262). Serve ao Staff e ao coordenador.
// Com baterias (RN267), as linhas ficam agrupadas por bateria e a posição vale para a prova inteira.
export function FormMarcas({
  participantes,
  menorMelhor,
  action,
}: {
  participantes: ParticipanteMarca[];
  menorMelhor: boolean;
  action: (formData: FormData) => void | Promise<void>;
}) {
  const r = rankearMarcas(participantes, menorMelhor);
  const posicao = new Map(r.linhas.map((l) => [l.equipeId, l.posicao]));
  const comBateria = participantes.some((p) => p.bateria !== null);

  const porNome = (a: ParticipanteMarca, b: ParticipanteMarca) => a.nome.localeCompare(b.nome, "pt-BR");
  const grupos: { titulo: string | null; itens: ParticipanteMarca[] }[] = [];
  if (comBateria) {
    const numeros = [...new Set(participantes.map((p) => p.bateria))].sort((a, b) => (a ?? 9999) - (b ?? 9999));
    for (const n of numeros) {
      grupos.push({
        titulo: n === null ? "Sem bateria" : `Bateria ${n}`,
        itens: participantes.filter((p) => p.bateria === n).sort((a, b) => (a.raia ?? 9999) - (b.raia ?? 9999) || porNome(a, b)),
      });
    }
  } else {
    grupos.push({
      titulo: null,
      itens: [...participantes].sort((a, b) => (posicao.get(a.equipeId) ?? 9999) - (posicao.get(b.equipeId) ?? 9999) || porNome(a, b)),
    });
  }

  return (
    <form action={action} className="space-y-3">
      {participantes.length === 0 && <p className="text-sm">Ninguém inscrito nesta prova ainda.</p>}
      {grupos.map((g) => (
        <div key={g.titulo ?? "unica"} className="space-y-1">
          {g.titulo && <h3 className="text-sm font-semibold">{g.titulo}</h3>}
          <ul className="space-y-1">
            {g.itens.map((p) => (
              <li key={p.equipeId} className="flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm">
                <span className="w-8 text-muted-foreground" title="Posição na prova inteira">
                  {posicao.get(p.equipeId) ? `${posicao.get(p.equipeId)}º` : "—"}
                </span>
                {comBateria && <span className="w-14 text-xs text-muted-foreground">{p.raia ? `Raia ${p.raia}` : ""}</span>}
                <span className="min-w-40 flex-1">
                  {p.nome} <span className="text-xs text-muted-foreground">({p.delegacao})</span>
                </span>
                <input
                  name={`marca_${p.equipeId}`}
                  defaultValue={p.marca !== null ? formatarMarca(p.marca, menorMelhor, false) : ""}
                  placeholder={menorMelhor ? "ex.: 58,32 ou 1:02,45" : "ex.: 5,40"}
                  inputMode="text"
                  className="w-36 rounded border px-2 py-1"
                  aria-label={`Marca de ${p.nome}`}
                />
                <label className="flex items-center gap-1 text-xs">
                  <input type="checkbox" name={`sem_${p.equipeId}`} defaultChecked={p.semMarca} />
                  sem marca
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {participantes.length > 0 && (
        <>
          <p className="text-xs text-muted-foreground">
            {menorMelhor ? "Tempo: segundos (58,32) ou minutos:segundos (1:02,45). Vence o menor tempo." : "Distância ou peso: número (5,40). Vence a maior marca."}{" "}
            “Sem marca” vale para quem não compareceu ou foi desclassificado. Marcas iguais dividem a posição. Com baterias, a classificação é pela marca de todas elas juntas.
          </p>
          <Button type="submit">Salvar marcas</Button>
        </>
      )}
    </form>
  );
}
