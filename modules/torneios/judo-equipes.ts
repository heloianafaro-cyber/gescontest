// RN305-RN308: judô (e outras lutas) por equipes. Cada confronto tem um combate por categoria de peso.
// Funções puras, sem acesso ao banco.

export type CategoriaEquipe = {
  nome: string; // ex.: "-66 kg", "66-73 kg", "+81 kg"
  min: number | null; // peso acima do qual a categoria começa (exclusivo); vazio na primeira
  max: number | null; // peso até o qual vai a categoria (inclusive); vazio na última
};

const NUM = "(\\d+(?:[.,]\\d+)?)";
const num = (s: string) => Number(s.replace(",", "."));

// Lê as categorias digitadas pelo coordenador: uma por linha (ou separadas por ponto e vírgula ou por vírgula + espaço).
//   -60      → até 60 kg          66-73 → de 66 (exclusive) até 73 kg        +90 → acima de 90 kg
// As categorias precisam ser contínuas (sem buracos nem sobreposição) e ter de 2 a 10 itens.
export function lerCategorias(texto: string): { erro: string } | { categorias: CategoriaEquipe[] } {
  const itens = texto
    .split(/[\n;]|,(?!\d)/)
    .map((s) => s.trim().replace(/\s*kg\s*$/i, "").replace(/\s+/g, ""))
    .filter(Boolean);
  if (itens.length < 2) return { erro: "Informe pelo menos 2 categorias de peso (ex.: -60, -66, -73, +73)." };
  if (itens.length > 10) return { erro: "O confronto pode ter no máximo 10 categorias." };

  type Bruta = { nome: string; min: number | null; max: number | null; aberta: "ate" | "acima" | null };
  const brutas: Bruta[] = [];
  for (const it of itens) {
    let m: RegExpMatchArray | null;
    if ((m = it.match(new RegExp(`^-${NUM}$`)))) {
      brutas.push({ nome: `-${m[1].replace(".", ",")} kg`, min: null, max: num(m[1]), aberta: "ate" });
    } else if ((m = it.match(new RegExp(`^\\+${NUM}$`)))) {
      brutas.push({ nome: `+${m[1].replace(".", ",")} kg`, min: num(m[1]), max: null, aberta: "acima" });
    } else if ((m = it.match(new RegExp(`^${NUM}-${NUM}$`)))) {
      const a = num(m[1]);
      const b = num(m[2]);
      if (b <= a) return { erro: `Categoria "${it}": o peso final precisa ser maior que o inicial.` };
      brutas.push({ nome: `${m[1].replace(".", ",")}-${m[2].replace(".", ",")} kg`, min: a, max: b, aberta: null });
    } else {
      return { erro: `Categoria "${it}" inválida. Use -60 (até 60 kg), 66-73 (de 66 a 73 kg) ou +90 (acima de 90 kg).` };
    }
  }
  if (brutas.filter((b) => b.aberta === "acima").length > 1) return { erro: "Só pode haver uma categoria \"acima de\" (a mais pesada)." };

  // Ordena do mais leve ao mais pesado.
  brutas.sort((x, y) => (x.max ?? Infinity) - (y.max ?? Infinity));
  const cats: CategoriaEquipe[] = [];
  for (let i = 0; i < brutas.length; i++) {
    const b = brutas[i];
    const anterior = cats[i - 1];
    let min = b.min;
    if (i === 0) {
      if (b.aberta === null) min = b.min; // a mais leve pode começar em um peso mínimo
    } else if (b.aberta === "ate") {
      min = anterior.max; // "-66" depois de "-60" vale de 60 (exclusive) a 66
    } else if (b.min !== anterior.max) {
      return { erro: `Categorias sem continuidade: depois de ${anterior.nome} deve vir uma que comece em ${anterior.max} kg.` };
    }
    if (i > 0 && b.max !== null && anterior.max !== null && b.max === anterior.max) {
      return { erro: `Categoria repetida: ${b.nome}.` };
    }
    cats.push({ nome: b.nome, min: i === 0 && b.aberta === "ate" ? null : min, max: b.max });
  }
  return { categorias: cats };
}

// O que o banco guarda (JSON) volta a ser lista; qualquer coisa fora do formato vira lista vazia.
export function categoriasDoJson(json: unknown): CategoriaEquipe[] {
  if (!Array.isArray(json)) return [];
  const saida: CategoriaEquipe[] = [];
  for (const c of json) {
    if (!c || typeof c !== "object") return [];
    const { nome, min, max } = c as Record<string, unknown>;
    if (typeof nome !== "string") return [];
    saida.push({ nome, min: typeof min === "number" ? min : null, max: typeof max === "number" ? max : null });
  }
  return saida;
}

// Texto para voltar ao formulário de edição: uma categoria por linha.
export function categoriasParaTexto(json: unknown): string {
  return categoriasDoJson(json)
    .map((c) => c.nome.replace(/\s*kg$/, ""))
    .join("\n");
}

// Peso dentro da categoria: acima do mínimo (exclusive) e até o máximo (inclusive).
export function pesoCabe(c: CategoriaEquipe, peso: number): boolean {
  if (c.min !== null && peso <= c.min) return false;
  if (c.max !== null && peso > c.max) return false;
  return true;
}

// Confere a escalação do chefe: categoria 1..N de cada atleta e o peso informado dentro da categoria.
// ordem: atleta -> número da categoria (null = reserva). Devolve a mensagem de erro, ou null se estiver certa.
export function validarEscalacao(
  categorias: CategoriaEquipe[],
  atletas: { id: number; nome: string; pesoKg: number | null }[],
  ordem: Map<number, number | null>
): string | null {
  for (const a of atletas) {
    const n = ordem.get(a.id) ?? null;
    if (n === null) continue;
    if (n < 1 || n > categorias.length) return `A categoria de ${a.nome} deve ser de 1 a ${categorias.length}.`;
    const c = categorias[n - 1];
    if (a.pesoKg !== null && !pesoCabe(c, a.pesoKg)) {
      return `${a.nome} (${String(a.pesoKg).replace(".", ",")} kg) não cabe na categoria ${c.nome}.`;
    }
  }
  return null;
}

// RN313: tolerância de peso opcional (kg) para quem também lutou no individual. O peso que vale para a categoria
// é o peso oficial menos a tolerância a que o atleta tem direito.
export function pesoEfetivo(pesoKg: number, toleranciaKg: number | null | undefined): number {
  return Math.max(0, pesoKg - (toleranciaKg ?? 0));
}

export type SituacaoPesagem = "MANTIDA" | "SUBIU" | "DESCEU" | "SEM_CATEGORIA" | "SEM_ESCALACAO";

// RN314: depois da pesagem oficial, o atleta escalado numa categoria que não comporta o peso vai para a categoria
// imediatamente acima (peso acima do máximo) ou abaixo (peso no limite inferior), se ela estiver livre; senão
// fica sem escalação e o chefe reescala. "ocupadas" = categorias de outros atletas da mesma equipe.
export function ajustarCategoria(
  categorias: CategoriaEquipe[],
  atual: number | null,
  peso: number,
  ocupadas: Set<number>
): { categoria: number | null; situacao: SituacaoPesagem; destino: number | null } {
  if (atual === null) return { categoria: null, situacao: "SEM_ESCALACAO", destino: null };
  if (pesoCabe(categorias[atual - 1], peso)) return { categoria: atual, situacao: "MANTIDA", destino: atual };
  const acima = categorias[atual - 1].max !== null && peso > (categorias[atual - 1].max as number);
  let destino: number | null = null;
  if (acima) {
    for (let n = atual + 1; n <= categorias.length; n++) if (pesoCabe(categorias[n - 1], peso)) { destino = n; break; }
  } else {
    for (let n = atual - 1; n >= 1; n--) if (pesoCabe(categorias[n - 1], peso)) { destino = n; break; }
  }
  if (destino === null || ocupadas.has(destino)) return { categoria: null, situacao: "SEM_CATEGORIA", destino };
  return { categoria: destino, situacao: acima ? "SUBIU" : "DESCEU", destino };
}
