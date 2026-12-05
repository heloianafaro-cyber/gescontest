// RN307-RN309: resultado de um confronto de luta por equipes (judô etc.), combate a combate (sem acesso ao banco).
import { pesoCabe, type CategoriaEquipe } from "./judo-equipes";

export type LadoLuta = "A" | "B";

export const FORMAS_COMBATE = ["IPPON", "IMOBILIZACAO", "PONTOS", "FINALIZACAO", "DECISAO", "DESCLASSIFICACAO", "WO"];

export type LinhaCombate = {
  categoria: number; // 1 = a mais leve
  atletaAId: number | null;
  atletaBId: number | null;
  vencedor: LadoLuta | null;
  forma: string | null;
  golden?: boolean; // RN311: o combate foi decidido no golden score
};

export type CombateValido = LinhaCombate; // com vencedor e forma preenchidos quando houve combate

export type ConfrontoValido = {
  placarA: number; // combates vencidos
  placarB: number;
  vencedor: LadoLuta;
  desempate: boolean; // decidido no combate de desempate (golden score)
  formaDesempate: string | null;
  combates: CombateValido[];
};

export function interpretarConfronto(
  categorias: CategoriaEquipe[],
  linhas: LinhaCombate[],
  desempate: { vencedor: LadoLuta | null; forma: string | null },
  pesos: Map<number, number | null>
): { erro: string } | ConfrontoValido {
  const combates: CombateValido[] = [];
  const usadosA = new Set<number>();
  const usadosB = new Set<number>();
  let a = 0;
  let b = 0;

  for (let i = 0; i < categorias.length; i++) {
    const n = i + 1;
    const c = categorias[i];
    const l = linhas.find((x) => x.categoria === n) ?? { categoria: n, atletaAId: null, atletaBId: null, vencedor: null, forma: null };

    for (const [lado, id, usados] of [["A", l.atletaAId, usadosA], ["B", l.atletaBId, usadosB]] as const) {
      if (id === null) continue;
      if (usados.has(id)) return { erro: "Um atleta não pode lutar em duas categorias do mesmo confronto." };
      usados.add(id);
      const peso = pesos.get(id) ?? null;
      if (peso !== null && !pesoCabe(c, peso)) {
        return { erro: `Categoria ${c.nome}: o atleta escolhido para a equipe ${lado} pesa ${String(peso).replace(".", ",")} kg e não cabe nela.` };
      }
    }

    if (l.atletaAId === null && l.atletaBId === null) {
      combates.push({ categoria: n, atletaAId: null, atletaBId: null, vencedor: null, forma: null }); // ninguém lutou
      continue;
    }
    if (l.atletaAId === null || l.atletaBId === null) {
      // RN308: categoria sem lutador dá a vitória do combate, por W.O., à outra equipe.
      const v: LadoLuta = l.atletaAId === null ? "B" : "A";
      if (v === "A") a++;
      else b++;
      combates.push({ categoria: n, atletaAId: l.atletaAId, atletaBId: l.atletaBId, vencedor: v, forma: "WO" });
      continue;
    }
    if (!l.vencedor) return { erro: `Categoria ${c.nome}: escolha o vencedor do combate.` };
    if (!l.forma || !FORMAS_COMBATE.includes(l.forma)) return { erro: `Categoria ${c.nome}: escolha a forma da vitória.` };
    if (l.vencedor === "A") a++;
    else b++;
    combates.push({ categoria: n, atletaAId: l.atletaAId, atletaBId: l.atletaBId, vencedor: l.vencedor, forma: l.forma, golden: !!l.golden });
  }

  if (a + b === 0) return { erro: "Nenhum combate foi informado: escale ao menos um lutador." };

  if (a !== b) {
    return { placarA: a, placarB: b, vencedor: a > b ? "A" : "B", desempate: false, formaDesempate: null, combates };
  }
  // RN309: empate em combates vencidos. Decide o combate de desempate (golden score).
  if (!desempate.vencedor) return { erro: `Empate em ${a} x ${b}: informe o vencedor do combate de desempate (golden score).` };
  if (!desempate.forma || !FORMAS_COMBATE.includes(desempate.forma)) {
    return { erro: "Informe a forma da vitória no combate de desempate." };
  }
  return { placarA: a, placarB: b, vencedor: desempate.vencedor, desempate: true, formaDesempate: desempate.forma, combates };
}
