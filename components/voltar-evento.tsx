import Link from "next/link";

// Atalho para a página Editar evento, usado em todas as telas de dentro do evento.
export function VoltarEvento({ eventoId }: { eventoId: number }) {
  return (
    <Link href={`/coordenador/eventos/${eventoId}/editar`} className="inline-block text-sm underline">
      ← Editar evento
    </Link>
  );
}
