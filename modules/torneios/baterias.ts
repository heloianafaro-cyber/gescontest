// RN267-RN270: baterias e raias das provas de marca. Lógica pura, sem banco.

export type Posicao = { equipeId: number; bateria: number; raia: number };

function embaralhar<T>(lista: T[], sorteio: () => number): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// RN267: com N inscritos e R raias, são ceil(N / R) baterias de tamanhos o mais parecidos possível.
// Sem raias (ou N <= R), uma bateria só. O sorteio decide a bateria e a raia de cada um.
export function distribuirBateriasAuto(equipeIds: number[], raias: number | null, sorteio: () => number = Math.random): Posicao[] {
  const n = equipeIds.length;
  if (n === 0) return [];
  const qtd = raias && raias > 0 ? Math.ceil(n / raias) : 1;
  const base = Math.floor(n / qtd);
  const extra = n % qtd; // as primeiras baterias recebem 1 a mais
  const sorteados = embaralhar(equipeIds, sorteio);
  const resultado: Posicao[] = [];
  let i = 0;
  for (let b = 1; b <= qtd; b++) {
    const tamanho = base + (b <= extra ? 1 : 0);
    const raiasDaBateria = embaralhar(Array.from({ length: tamanho }, (_, k) => k + 1), sorteio);
    for (let k = 0; k < tamanho; k++) {
      resultado.push({ equipeId: sorteados[i++], bateria: b, raia: raiasDaBateria[k] });
    }
  }
  return resultado;
}

// RN269: confere o ajuste manual. Devolve a mensagem de erro, ou null se estiver tudo certo.
export function validarBaterias(entradas: { equipeId: number; bateria: number | null; raia: number | null }[], raias: number | null): string | null {
  const usadas = new Set<string>();
  for (const e of entradas) {
    if (e.bateria === null) {
      if (e.raia !== null) return "Informe a bateria de quem tem raia.";
      continue;
    }
    if (!Number.isInteger(e.bateria) || e.bateria < 1) return "A bateria deve ser um número inteiro a partir de 1.";
    if (e.raia === null) continue;
    if (!Number.isInteger(e.raia) || e.raia < 1) return "A raia deve ser um número inteiro a partir de 1.";
    if (raias !== null && e.raia > raias) return `A raia ${e.raia} não existe: a prova tem ${raias} raia(s).`;
    const chave = `${e.bateria}-${e.raia}`;
    if (usadas.has(chave)) return `Duas pessoas na raia ${e.raia} da bateria ${e.bateria}.`;
    usadas.add(chave);
  }
  if (raias !== null) {
    const porBateria = new Map<number, number>();
    for (const e of entradas) if (e.bateria !== null) porBateria.set(e.bateria, (porBateria.get(e.bateria) ?? 0) + 1);
    for (const [b, q] of porBateria) if (q > raias) return `A bateria ${b} tem ${q} pessoas, mais que as ${raias} raias.`;
  }
  return null;
}
