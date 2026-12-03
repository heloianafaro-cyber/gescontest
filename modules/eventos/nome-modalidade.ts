// Nome completo da modalidade para quem não é o coordenador:
// "Xadrez · Feminino – em equipes" (modalidade principal + prova/variação).
// Modalidade avulsa (sem modalidade principal) mostra só o próprio nome.
export function nomeModalidade(m: { nome: string; mae?: { nome: string } | null }): string {
  return m.mae ? `${m.mae.nome} · ${m.nome}` : m.nome;
}
