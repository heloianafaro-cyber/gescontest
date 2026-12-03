import Link from "next/link";
import { exigirPerfil } from "@/modules/usuarios/sessao";
   import { criarEvento } from "@/modules/eventos/acoes";
   import { FormEvento } from "@/components/form-evento";

   export const instant = false;

   export default async function NovoEvento() {
     await exigirPerfil("PROF");
     return (
       <main className="space-y-4 p-8">
         <Link href="/coordenador/eventos" className="inline-block text-sm underline">← Eventos</Link>
         <h1 className="text-xl font-semibold">Novo evento</h1>
         <FormEvento acao={criarEvento} rotuloBotao="Criar evento" />
       </main>
     );
   }
