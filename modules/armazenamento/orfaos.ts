// RN291-RN293: arquivo órfão é um arquivo do armazenamento (fichas/, regulamentos/, recursos/) que nenhum registro do banco usa.
// Lógica pura (sem banco e sem armazenamento), verificada em Node.

export type ObjetoArmazenado = { chave: string; modificadoEm: Date };

export const PREFIXOS_VERIFICADOS = ["fichas/", "regulamentos/", "recursos/"] as const;
export const CARENCIA_HORAS = 24; // arquivo recém-enviado pode ainda não ter registro (envio em andamento)
export const MAXIMO_POR_EXECUCAO = 200;

export type DecisaoOrfaos = {
  orfaos: string[]; // chaves que podem ser apagadas agora
  emCarencia: number; // sem registro, mas novos demais
  analisados: number;
  abortado: boolean; // trava de segurança acionada: nada deve ser apagado
  motivo: string | null;
};

export function decidirOrfaos(entrada: {
  objetos: ObjetoArmazenado[];
  referenciadas: Set<string>;
  agora: Date;
  carenciaHoras?: number;
  maximo?: number;
}): DecisaoOrfaos {
  const carencia = (entrada.carenciaHoras ?? CARENCIA_HORAS) * 60 * 60 * 1000;
  const maximo = entrada.maximo ?? MAXIMO_POR_EXECUCAO;

  const semRegistro = entrada.objetos.filter(
    (o) => PREFIXOS_VERIFICADOS.some((p) => o.chave.startsWith(p)) && !entrada.referenciadas.has(o.chave)
  );
  const velhos = semRegistro.filter((o) => entrada.agora.getTime() - o.modificadoEm.getTime() >= carencia);
  const base = { analisados: entrada.objetos.length, emCarencia: semRegistro.length - velhos.length };

  // Trava: se mais da metade dos arquivos parece órfã, algo está errado (consulta incompleta, banco trocado...). Não apaga nada.
  if (entrada.objetos.length >= 20 && velhos.length > entrada.objetos.length / 2) {
    return {
      ...base,
      orfaos: [],
      abortado: true,
      motivo: `Mais da metade dos arquivos (${velhos.length} de ${entrada.objetos.length}) parece órfã. Nada foi apagado; confira o banco e o armazenamento.`,
    };
  }
  return { ...base, orfaos: velhos.slice(0, maximo).map((o) => o.chave), abortado: false, motivo: null };
}
