import Link from "next/link";
import { redirect } from "next/navigation";
import { delegacaoDoChefe } from "@/modules/eventos/lista-delegacao";

export const instant = false;

// RN299: a delegação pertence a um único evento: abre direto a lista dela.
export default async function ListasDaDelegacao() {
  const delegacao = await delegacaoDoChefe();
  if (delegacao?.eventoId) redirect(`/tecnico/listas/${delegacao.eventoId}`);
  return (
    <main className="space-y-4 p-8">
      <h1 className="text-xl font-semibold">Lista da delegação</h1>
      <p>
        {delegacao
          ? "Sua delegação ainda não está ligada a um evento. Fale com o coordenador."
          : "Sua conta ainda não está ligada a uma delegação."}
      </p>
      <Link href="/tecnico" className="text-sm underline">Voltar</Link>
    </main>
  );
}
