import Link from "next/link";
import { redirect } from "next/navigation";
import { delegacaoDoChefe } from "@/modules/eventos/lista-delegacao";

export const instant = false;

// RN299: o chefe cuida só da própria delegação, que pertence a um único evento: vai direto às equipes dele.
export default async function EquipesDoChefe() {
  const delegacao = await delegacaoDoChefe();
  if (delegacao?.eventoId) redirect(`/tecnico/equipes/${delegacao.eventoId}`);
  return (
    <main className="space-y-3 p-8">
      <h1 className="text-xl font-semibold">Equipes</h1>
      <p>
        {delegacao
          ? "Sua delegação ainda não está ligada a um evento. Fale com o coordenador."
          : "Sua conta ainda não está ligada a uma delegação. Fale com o coordenador."}
      </p>
      <Link href="/tecnico" className="text-sm underline">Voltar</Link>
    </main>
  );
}
