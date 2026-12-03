import { redirect } from "next/navigation";

export const instant = false;

// RN295: a ordem dos tabuleiros agora é definida dentro de "Equipes" (cada equipe de xadrez por equipes).
export default function Tabuleiros() {
  redirect("/tecnico/equipes");
}
