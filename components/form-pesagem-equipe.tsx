"use client";

import { useActionState } from "react";
import type { EstadoForm } from "@/modules/eventos/acoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormPesagemEquipe(p: {
  acao: (estado: EstadoForm, formData: FormData) => Promise<EstadoForm>;
  peso: string;
  confirmado: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(p.acao, { erro: "" } as EstadoForm);
  return (
    <form action={enviar} className="space-y-1">
      <div className="flex items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor="peso">Peso oficial (kg)</Label>
          <Input id="peso" name="peso" type="number" step="0.1" min={20} defaultValue={estado.valores?.peso ?? p.peso} className="w-28" />
        </div>
        <Button type="submit" disabled={pendente}>{p.confirmado ? "Refazer pesagem" : "Confirmar pesagem"}</Button>
      </div>
      {estado.erro && <p className="text-sm text-red-600">{estado.erro}</p>}
      {estado.valores?.ok && <p className="text-sm text-green-700">{estado.valores.msg}</p>}
    </form>
  );
}
