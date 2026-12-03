import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { prisma } from "@/lib/prisma";
import { apagarArquivo } from "@/lib/storage";
import { decidirOrfaos, PREFIXOS_VERIFICADOS, type ObjetoArmazenado } from "./orfaos";

export type ResultadoOrfaos = {
  analisados: number;
  apagados: number;
  simulados: number;
  emCarencia: number;
  falhas: number;
  abortado: boolean;
  motivo: string | null;
};

async function listarArquivos(): Promise<ObjetoArmazenado[]> {
  const s3 = new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
  });
  const bucket = process.env.S3_BUCKET;
  if (!bucket) throw new Error("S3_BUCKET não configurado.");
  const todos: ObjetoArmazenado[] = [];
  for (const prefixo of PREFIXOS_VERIFICADOS) {
    let token: string | undefined;
    do {
      const r = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefixo, ContinuationToken: token }));
      for (const o of r.Contents ?? []) if (o.Key && o.LastModified) todos.push({ chave: o.Key, modificadoEm: o.LastModified });
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
  }
  return todos;
}

// RN291-RN293: apaga do armazenamento os arquivos que nenhum registro usa (envio que deu erro, evento ou modalidade excluídos).
// Travas: só arquivos com mais de 24 horas, no máximo 200 por dia e nada é apagado se mais da metade parecer órfã.
// Com simular = true nada é apagado. Qualquer erro na leitura aborta sem apagar.
export async function limparArquivosOrfaos(simular = false): Promise<ResultadoOrfaos> {
  const vazio: ResultadoOrfaos = { analisados: 0, apagados: 0, simulados: 0, emCarencia: 0, falhas: 0, abortado: false, motivo: null };
  try {
    const [objetos, fichas, regulamentos, recursos] = await Promise.all([
      listarArquivos(),
      prisma.usuario.findMany({ where: { fichaArquivo: { not: null } }, select: { fichaArquivo: true } }),
      prisma.regulamento.findMany({ select: { chave: true } }),
      prisma.impugnacao.findMany({ where: { recursoArquivo: { not: null } }, select: { recursoArquivo: true } }),
    ]);
    const referenciadas = new Set<string>([
      ...fichas.map((f) => f.fichaArquivo as string),
      ...regulamentos.map((r) => r.chave),
      ...recursos.map((r) => r.recursoArquivo as string),
    ]);
    const d = decidirOrfaos({ objetos, referenciadas, agora: new Date() });
    const r: ResultadoOrfaos = { ...vazio, analisados: d.analisados, emCarencia: d.emCarencia, abortado: d.abortado, motivo: d.motivo };
    if (d.abortado) return r;
    if (simular) return { ...r, simulados: d.orfaos.length };
    for (const chave of d.orfaos) {
      try {
        await apagarArquivo(chave);
        r.apagados++;
      } catch {
        r.falhas++; // tenta de novo amanhã
      }
    }
    return r;
  } catch (e) {
    return { ...vazio, abortado: true, motivo: `Limpeza de arquivos órfãos não executada: ${e instanceof Error ? e.message : "erro desconhecido"}` };
  }
}
