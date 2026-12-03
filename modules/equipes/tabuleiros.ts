// RN295: lê e confere a ordem dos tabuleiros digitada pelo chefe (sem acessar o banco).
// Campos "t:<atletaId>" com o número do tabuleiro; vazio = reserva (não joga em tabuleiro).

export function lerOrdemTabuleiros(
  entradas: Iterable<[string, FormDataEntryValue]>,
  atletaIds: number[]
): { ordem: Map<number, number | null> } | { erro: string } {
  const ordem = new Map<number, number | null>(atletaIds.map((id) => [id, null]));
  const usados = new Map<number, number>(); // tabuleiro -> atleta
  for (const [campo, valor] of entradas) {
    if (!campo.startsWith("t:")) continue;
    const id = Number(campo.slice(2));
    if (!ordem.has(id)) continue; // atleta que não é da equipe: ignora
    const texto = String(valor).trim();
    if (texto === "") continue;
    const n = Number(texto);
    if (!Number.isInteger(n) || n < 1 || n > 10) return { erro: "O tabuleiro deve ser um número inteiro de 1 a 10." };
    if (usados.has(n)) return { erro: `O tabuleiro ${n} foi dado a mais de um atleta.` };
    usados.set(n, id);
    ordem.set(id, n);
  }
  return { ordem };
}
