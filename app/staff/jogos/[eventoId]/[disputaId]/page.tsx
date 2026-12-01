import { exigirPerfil } from "@/modules/usuarios/sessao";
import { registrarComoStaff } from "@/modules/torneios/acoes-resultados";
import { PaginaResultado } from "@/components/pagina-resultado";
import { prisma } from "@/lib/prisma";
import { categoriaDoFormato, dadosDaCategoria } from "@/modules/torneios/categorias";

export const instant = false;

export default async function ResultadoStaff({
  params,
}: {
  params: Promise<{ eventoId: string; disputaId: string }>;
}) {
  await exigirPerfil("STAFF");
  const { eventoId, disputaId } = await params;
  const d = await prisma.disputa.findUnique({
    where: { id: Number(disputaId) },
    select: { torneio: { select: { modalidade: { select: { formatoPlacar: true, tipoJogo: true } } } } },
  });
  const slug = dadosDaCategoria(categoriaDoFormato(d?.torneio.modalidade.formatoPlacar, d?.torneio.modalidade.tipoJogo)).slug;

  return (
    <PaginaResultado
      disputaId={Number(disputaId)}
      eventoId={Number(eventoId)}
      papel="STAFF"
      voltar={`/staff/jogos/${eventoId}?categoria=${slug}`}
      acao={registrarComoStaff.bind(null, Number(eventoId), Number(disputaId))}
    />
  );
}
