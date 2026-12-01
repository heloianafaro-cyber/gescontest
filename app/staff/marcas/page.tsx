import { redirect } from "next/navigation";

// As provas de marca fazem parte do Registro de resultados.
export default function MarcasDoStaff() {
  redirect("/staff/jogos");
}
