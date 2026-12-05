import { redirect } from "next/navigation";

export const instant = false;

// Parte 61: as modalidades com provas ou variações passaram a ser gerenciadas na própria página Modalidades.
export default async function ModalidadesMae({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/coordenador/eventos/${id}/modalidades`);
}
