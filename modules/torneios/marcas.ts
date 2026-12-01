// RN259-RN264: provas de marca (tempo, distância ou peso). Lógica pura, sem banco.

export type ParteMarca = { equipeId: number; marca: number | null; semMarca: boolean };
export type LinhaMarca = { equipeId: number; posicao: number; marca: number };

// Aceita "58,32", "58.32", "1:02,45" e "1:02:45,5" (tempo) ou "5,40" (distância/peso).
export function interpretarMarca(texto: string, menorMelhor: boolean): { erro: string } | { valor: number } {
  const t = texto.trim().toLowerCase().replace(/\s*(kg|m|s|seg|segundos?)$/, "").replace(",", ".");
  if (t === "") return { erro: "Marca vazia." };
  if (menorMelhor && t.includes(":")) {
    const partes = t.split(":");
    if (partes.length > 3) return { erro: "Use no máximo horas:minutos:segundos." };
    const nums = partes.map(Number);
    if (nums.some((n) => !Number.isFinite(n) || n < 0)) return { erro: "Tempo inválido." };
    const [h, m, s] = partes.length === 3 ? nums : [0, nums[0], nums[1]];
    if (s >= 60 || m >= 60) return { erro: "Minutos e segundos devem ser menores que 60." };
    const total = h * 3600 + m * 60 + s;
    return total > 0 ? { valor: Math.round(total * 100) / 100 } : { erro: "A marca precisa ser maior que zero." };
  }
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0) return { erro: "Informe um número maior que zero." };
  return { valor: Math.round(n * 100) / 100 };
}

// Texto para mostrar (com unidade de tempo) ou para preencher o campo (sem unidade).
export function formatarMarca(v: number, menorMelhor: boolean, comUnidade = true): string {
  if (!menorMelhor) return v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const cs = Math.round(v * 100);
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = String(cs % 100).padStart(2, "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${c}`;
  if (m > 0) return `${m}:${String(s).padStart(2, "0")},${c}`;
  return `${s},${c}${comUnidade ? " s" : ""}`;
}

// RN261: ordena pela marca. Marcas iguais dividem a posição (1, 1, 3...).
export function rankearMarcas(partes: ParteMarca[], menorMelhor: boolean) {
  const validos = partes.filter((p) => !p.semMarca && p.marca !== null) as (ParteMarca & { marca: number })[];
  validos.sort((a, b) => (menorMelhor ? a.marca - b.marca : b.marca - a.marca));
  const linhas: LinhaMarca[] = validos.map((p, i) => {
    const ant = validos[i - 1];
    const igual = ant && Math.abs(ant.marca - p.marca) < 0.000001;
    return { equipeId: p.equipeId, marca: p.marca, posicao: igual ? 0 : i + 1 };
  });
  linhas.forEach((l, i) => {
    if (l.posicao === 0) l.posicao = linhas[i - 1].posicao;
  });
  return {
    linhas,
    semMarca: partes.filter((p) => p.semMarca).map((p) => p.equipeId),
    pendentes: partes.filter((p) => !p.semMarca && p.marca === null).map((p) => p.equipeId),
  };
}

// RN262: o pódio fica pronto quando todos os participantes têm marca ou foram marcados "sem marca".
export function podioDeMarcas(partes: ParteMarca[], menorMelhor: boolean) {
  const r = rankearMarcas(partes, menorMelhor);
  if (partes.length === 0) return { completo: false, colocacoes: [], pendente: "Ninguém inscrito na prova." };
  if (r.pendentes.length > 0) return { completo: false, colocacoes: [], pendente: "Faltam marcas de alguns participantes." };
  if (r.linhas.length === 0) return { completo: false, colocacoes: [], pendente: "Nenhuma marca válida." };
  return {
    completo: true,
    pendente: "",
    colocacoes: r.linhas.filter((l) => l.posicao <= 3).map((l) => ({ posicao: l.posicao, equipeId: l.equipeId })),
  };
}
