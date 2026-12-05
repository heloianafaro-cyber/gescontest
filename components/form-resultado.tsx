"use client";

import { useActionState, useState } from "react";
import type { EstadoForm } from "@/modules/eventos/acoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const estiloSelect =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-2";

type Props = {
  acao: (estado: EstadoForm, formData: FormData) => Promise<EstadoForm>;
  equipeA: string;
  equipeB: string;
  formato: string | null; // CORRIDO | SETS | LUTA | MENTE
  mataMata: boolean;
  setsParaVencer: number | null;
  desempate: string | null;
  prorrogacaoMin: number | null;
  formas: { valor: string; rotulo: string }[];
  status: string;
  podeAnular: boolean;
  inicial: Record<string, string>; // valores já gravados (para corrigir)
  termo: string; // "jogo" ou "combate"
  // Xadrez por equipes (RN294-RN296): número de tabuleiros e atletas de cada equipe (só Staff/coordenador veem os nomes).
  tabuleiros?: number | null;
  atletasA?: { id: number; nome: string }[];
  atletasB?: { id: number; nome: string }[];
  // Luta por equipes (RN307): nomes das categorias de peso, da mais leve à mais pesada.
  categorias?: string[];
};

// Meios-pontos em texto (5 → 2½).
function meios(n: number) {
  if (n % 2 === 0) return String(n / 2);
  return n < 2 ? "½" : `${Math.floor(n / 2)}½`;
}

export function FormResultado(p: Props) {
  const [estado, enviar, pendente] = useActionState(p.acao, { erro: "" } as EstadoForm);
  const v = (campo: string) => estado.valores?.[campo] ?? p.inicial[campo] ?? "";
  const maxSets = p.setsParaVencer ? p.setsParaVencer * 2 - 1 : 0;
  const fechado = p.status === "ENCERRADA" || p.status === "WO";
  const [forma, setForma] = useState(v("forma"));
  const podeLimpar = fechado || p.status === "EM_ANDAMENTO" || p.status === "ANULADA";
  // Esportes da mente: o resultado já gravado vira a opção marcada (1x0, 0x0 ou 0x1).
  const pa = v("placarA");
  const pb = v("placarB");
  const porEquipes = p.formato === "MENTE" && !!p.tabuleiros && p.tabuleiros >= 2;
  const totalTab = porEquipes ? (p.tabuleiros as number) : 0;
  const [resTab, setResTab] = useState<string[]>(() =>
    Array.from({ length: totalTab }, (_, i) => v(`tab${i + 1}Res`))
  );
  // Luta por equipes (RN307-RN309): um combate por categoria; categoria com lutador de um lado só vale vitória por W.O.
  const lutaEquipes = p.formato === "LUTA" && !!p.categorias && p.categorias.length > 0;
  const cats = lutaEquipes ? (p.categorias as string[]) : [];
  const [resCat, setResCat] = useState<string[]>(() => cats.map((_, i) => v(`tab${i + 1}Res`)));
  const [selA, setSelA] = useState<string[]>(() => cats.map((_, i) => v(`tab${i + 1}A`)));
  const [selB, setSelB] = useState<string[]>(() => cats.map((_, i) => v(`tab${i + 1}B`)));
  const placarLuta = cats.reduce(
    (acc, _, i) => {
      const a = selA[i];
      const b = selB[i];
      if (a && !b) acc.a++;
      else if (b && !a) acc.b++;
      else if (a && b) {
        if (resCat[i] === "A") acc.a++;
        else if (resCat[i] === "B") acc.b++;
        else acc.faltam++;
      }
      return acc;
    },
    { a: 0, b: 0, faltam: 0 }
  );
  const empatouLuta = lutaEquipes && placarLuta.faltam === 0 && placarLuta.a === placarLuta.b && placarLuta.a > 0;
  const somaA = resTab.reduce((s, r) => s + (r === "A" ? 2 : r === "EMPATE" ? 1 : 0), 0);
  const somaB = resTab.reduce((s, r) => s + (r === "B" ? 2 : r === "EMPATE" ? 1 : 0), 0);
  const faltam = resTab.filter((r) => !r).length;
  const mente = !pa && !pb && !fechado ? "" : Number(pa) > Number(pb) ? "A" : Number(pb) > Number(pa) ? "B" : fechado ? "EMPATE" : "";

  return (
    <form action={enviar} className="max-w-lg space-y-5">
      {porEquipes && (
        <div className="space-y-3">
          <p className="text-sm font-medium">Resultado por tabuleiro</p>
          <p className="text-xs text-muted-foreground">
            Os atletas já vêm da escalação das equipes; troque se algum jogou em outro tabuleiro neste confronto.
          </p>
          {Array.from({ length: totalTab }, (_, i) => i + 1).map((n) => (
            <div key={n} className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">Tabuleiro {n}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor={`tab${n}A`}>{p.equipeA}</Label>
                  <select id={`tab${n}A`} name={`tab${n}A`} className={estiloSelect} defaultValue={v(`tab${n}A`)}>
                    <option value="">— (não informado)</option>
                    {(p.atletasA ?? []).map((a) => (
                      <option key={a.id} value={a.id}>{a.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`tab${n}B`}>{p.equipeB}</Label>
                  <select id={`tab${n}B`} name={`tab${n}B`} className={estiloSelect} defaultValue={v(`tab${n}B`)}>
                    <option value="">— (não informado)</option>
                    {(p.atletasB ?? []).map((a) => (
                      <option key={a.id} value={a.id}>{a.nome}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`tab${n}Res`}>Resultado</Label>
                <select
                  id={`tab${n}Res`}
                  name={`tab${n}Res`}
                  className={estiloSelect}
                  value={resTab[n - 1] ?? ""}
                  onChange={(e) => setResTab((r) => r.map((x, k) => (k === n - 1 ? e.target.value : x)))}
                >
                  <option value="">Escolha...</option>
                  <option value="A">Vitória de {p.equipeA} (1 – 0)</option>
                  <option value="EMPATE">Empate (½ – ½)</option>
                  <option value="B">Vitória de {p.equipeB} (0 – 1)</option>
                </select>
              </div>
            </div>
          ))}
          <p className="text-sm">
            Placar do confronto: <strong>{p.equipeA} {meios(somaA)} – {meios(somaB)} {p.equipeB}</strong>
            {faltam > 0 && <span className="text-muted-foreground"> ({faltam} tabuleiro(s) sem resultado)</span>}
          </p>
          {p.mataMata && (
            <div className="space-y-1 rounded-lg border p-3">
              <Label htmlFor="vencedorDesempate">Se terminar empatado: vencedor do desempate</Label>
              <select id="vencedorDesempate" name="vencedorDesempate" className={estiloSelect} defaultValue={v("vencedorDesempate")}>
                <option value="">—</option>
                <option value="A">{p.equipeA}</option>
                <option value="B">{p.equipeB}</option>
              </select>
              <p className="text-xs text-muted-foreground">No mata-mata não há empate: o coordenador ou o Staff informa quem avança.</p>
            </div>
          )}
        </div>
      )}

      {lutaEquipes && (
        <div className="space-y-3">
          <p className="text-sm font-medium">Combates por categoria de peso</p>
          <p className="text-xs text-muted-foreground">
            Os lutadores já vêm da escalação das equipes; troque se alguém lutou em outra categoria neste confronto.
            Categoria com lutador de um lado só dá a vitória do combate, por W.O., à outra equipe; sem lutador dos dois lados, não há combate.
          </p>
          {cats.map((nome, i) => {
            const n = i + 1;
            const so = (!!selA[i] && !selB[i]) || (!selA[i] && !!selB[i]);
            const nenhum = !selA[i] && !selB[i];
            return (
              <div key={n} className="space-y-2 rounded-lg border p-3">
                <p className="text-sm font-medium">Categoria {nome}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`tab${n}A`}>{p.equipeA}</Label>
                    <select
                      id={`tab${n}A`}
                      name={`tab${n}A`}
                      className={estiloSelect}
                      value={selA[i] ?? ""}
                      onChange={(e) => setSelA((s) => s.map((x, k) => (k === i ? e.target.value : x)))}
                    >
                      <option value="">— (sem lutador)</option>
                      {(p.atletasA ?? []).map((a) => (
                        <option key={a.id} value={a.id}>{a.nome}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`tab${n}B`}>{p.equipeB}</Label>
                    <select
                      id={`tab${n}B`}
                      name={`tab${n}B`}
                      className={estiloSelect}
                      value={selB[i] ?? ""}
                      onChange={(e) => setSelB((s) => s.map((x, k) => (k === i ? e.target.value : x)))}
                    >
                      <option value="">— (sem lutador)</option>
                      {(p.atletasB ?? []).map((a) => (
                        <option key={a.id} value={a.id}>{a.nome}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {nenhum && <p className="text-xs text-muted-foreground">Sem lutadores: este combate não acontece.</p>}
                {so && (
                  <p className="text-xs text-muted-foreground">
                    Vitória por W.O. de {selA[i] ? p.equipeA : p.equipeB} (sem lutador na outra equipe).
                  </p>
                )}
                {!nenhum && !so && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor={`tab${n}Res`}>Vencedor</Label>
                      <select
                        id={`tab${n}Res`}
                        name={`tab${n}Res`}
                        className={estiloSelect}
                        value={resCat[i] ?? ""}
                        onChange={(e) => setResCat((r) => r.map((x, k) => (k === i ? e.target.value : x)))}
                      >
                        <option value="">Escolha...</option>
                        <option value="A">{p.equipeA}</option>
                        <option value="B">{p.equipeB}</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`tab${n}Forma`}>Forma da vitória</Label>
                      <select id={`tab${n}Forma`} name={`tab${n}Forma`} className={estiloSelect} defaultValue={v(`tab${n}Forma`)}>
                        <option value="">Escolha...</option>
                        {p.formas.map((f) => (
                          <option key={f.valor} value={f.valor}>{f.rotulo}</option>
                        ))}
                        <option value="WO">W.O. (não compareceu)</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-sm sm:col-span-2">
                      <input type="checkbox" name={`tab${n}Golden`} defaultChecked={v(`tab${n}Golden`) === "on"} />
                      Combate decidido no golden score
                    </label>
                  </div>
                )}
              </div>
            );
          })}
          <p className="text-sm">
            Placar do confronto: <strong>{p.equipeA} {placarLuta.a} – {placarLuta.b} {p.equipeB}</strong>
            {placarLuta.faltam > 0 && <span className="text-muted-foreground"> ({placarLuta.faltam} combate(s) sem vencedor)</span>}
          </p>
          {(empatouLuta || v("goldenRes")) && (
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">Combate de desempate (golden score)</p>
              <p className="text-xs text-muted-foreground">
                O confronto empatou em combates vencidos; o vencedor do combate de desempate leva o confronto.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="goldenRes">Vencedor do desempate</Label>
                  <select id="goldenRes" name="goldenRes" className={estiloSelect} defaultValue={v("goldenRes")}>
                    <option value="">Escolha...</option>
                    <option value="A">{p.equipeA}</option>
                    <option value="B">{p.equipeB}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="goldenForma">Forma da vitória</Label>
                  <select id="goldenForma" name="goldenForma" className={estiloSelect} defaultValue={v("goldenForma")}>
                    <option value="">Escolha...</option>
                    {p.formas.map((f) => (
                      <option key={f.valor} value={f.valor}>{f.rotulo}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {p.formato === "MENTE" && !porEquipes && (
        <div className="space-y-3">
          <p className="text-sm font-medium">Resultado da partida</p>
          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" name="resultadoMente" value="A" defaultChecked={mente === "A"} />
              Vitória de {p.equipeA} <span className="text-muted-foreground">(1 – 0)</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="resultadoMente" value="EMPATE" defaultChecked={mente === "EMPATE"} />
              Empate <span className="text-muted-foreground">(½ – ½)</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="resultadoMente" value="B" defaultChecked={mente === "B"} />
              Vitória de {p.equipeB} <span className="text-muted-foreground">(0 – 1)</span>
            </label>
          </div>
          {p.mataMata && (
            <div className="space-y-1 rounded-lg border p-3">
              <Label htmlFor="vencedorDesempate">Se terminar empatado: vencedor do desempate</Label>
              <select id="vencedorDesempate" name="vencedorDesempate" className={estiloSelect} defaultValue={v("vencedorDesempate")}>
                <option value="">—</option>
                <option value="A">{p.equipeA}</option>
                <option value="B">{p.equipeB}</option>
              </select>
              <p className="text-xs text-muted-foreground">No mata-mata não há empate: informe quem venceu a partida de desempate.</p>
            </div>
          )}
        </div>
      )}

      {p.formato === "CORRIDO" && (
        <div className="space-y-3">
          <div className="flex items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="placarA">{p.equipeA}</Label>
              <Input id="placarA" name="placarA" type="number" min={0} defaultValue={v("placarA")} className="w-24" />
            </div>
            <span className="pb-2">x</span>
            <div className="space-y-1">
              <Label htmlFor="placarB">{p.equipeB}</Label>
              <Input id="placarB" name="placarB" type="number" min={0} defaultValue={v("placarB")} className="w-24" />
            </div>
          </div>

          {p.desempate === "PRORROGACAO_PENALTIS" && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="prorrogacao" defaultChecked={v("prorrogacao") === "on"} />
              Foi para a prorrogação{p.prorrogacaoMin ? ` (${p.prorrogacaoMin} min)` : ""}; o placar acima já a inclui
            </label>
          )}

          {p.mataMata && (
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">
                {p.desempate ? "Se terminar empatado: pênaltis" : "Se terminar empatado: informe o vencedor"}
              </p>
              {p.desempate && (
                <div className="flex items-end gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="penaltisA">Pênaltis {p.equipeA}</Label>
                    <Input id="penaltisA" name="penaltisA" type="number" min={0} defaultValue={v("penaltisA")} className="w-24" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="penaltisB">Pênaltis {p.equipeB}</Label>
                    <Input id="penaltisB" name="penaltisB" type="number" min={0} defaultValue={v("penaltisB")} className="w-24" />
                  </div>
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="vencedorDesempate">Vencedor do desempate</Label>
                <select id="vencedorDesempate" name="vencedorDesempate" className={estiloSelect} defaultValue={v("vencedorDesempate")}>
                  <option value="">—</option>
                  <option value="A">{p.equipeA}</option>
                  <option value="B">{p.equipeB}</option>
                </select>
                {p.desempate && (
                  <p className="text-xs text-muted-foreground">
                    Com o placar dos pênaltis preenchido, o vencedor é calculado sozinho (opcional).
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {p.formato === "SETS" && (
        <div className="space-y-2">
          <p className="text-sm font-medium">
            Placar de cada set ({p.equipeA} x {p.equipeB}) — melhor de {maxSets}
          </p>
          {Array.from({ length: maxSets }, (_, i) => i + 1).map((n) => (
            <div key={n} className="flex items-center gap-2 text-sm">
              <span className="w-12 text-muted-foreground">Set {n}</span>
              <Input name={`set${n}A`} type="number" min={0} defaultValue={v(`set${n}A`)} className="w-20" />
              <span>x</span>
              <Input name={`set${n}B`} type="number" min={0} defaultValue={v(`set${n}B`)} className="w-20" />
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Deixe em branco os sets que não foram disputados.</p>
        </div>
      )}

      {p.formato === "LUTA" && !lutaEquipes && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="vencedorLuta">Vencedor</Label>
            <select id="vencedorLuta" name="vencedorLuta" className={estiloSelect} defaultValue={v("vencedorLuta")}>
              <option value="">Escolha...</option>
              <option value="A">{p.equipeA}</option>
              <option value="B">{p.equipeB}</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="forma">Forma da vitória</Label>
            <select id="forma" name="forma" className={estiloSelect} value={forma} onChange={(e) => setForma(e.target.value)}>
              <option value="">Escolha...</option>
              {p.formas.map((f) => (
                <option key={f.valor} value={f.valor}>{f.rotulo}</option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="goldenLuta" defaultChecked={v("goldenLuta") === "on"} />
            Luta decidida no golden score
          </label>
          {forma === "PONTOS" && (
            <div className="flex items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor="placarA">Pontos {p.equipeA}</Label>
                <Input id="placarA" name="placarA" type="number" min={0} defaultValue={v("placarA")} className="w-24" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="placarB">Pontos {p.equipeB}</Label>
                <Input id="placarB" name="placarB" type="number" min={0} defaultValue={v("placarB")} className="w-24" />
              </div>
            </div>
          )}
        </div>
      )}

      {estado.erro && <p className="text-sm text-red-600">{estado.erro}</p>}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="acao" value="encerrar" disabled={pendente}>
          {fechado ? "Salvar correção" : `Encerrar ${p.termo}`}
        </Button>
        {podeLimpar && (
          <Button
            type="submit"
            name="acao"
            value="limpar"
            variant="outline"
            disabled={pendente}
            onClick={(e) => {
              if (!window.confirm(`Limpar o resultado e voltar o ${p.termo} para "agendado"?`)) e.preventDefault();
            }}
          >
            Limpar resultado
          </Button>
        )}
        {p.status === "AGENDADA" && (
          <Button type="submit" name="acao" value="iniciar" variant="outline" disabled={pendente}>
            Marcar como em andamento
          </Button>
        )}
      </div>

      <div className="space-y-2 rounded-lg border p-3">
        <p className="text-sm font-medium">W.O.</p>
        <div className="flex items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="woLado">Quem deu W.O.?</Label>
            <select id="woLado" name="woLado" className={estiloSelect} defaultValue={v("woLado")}>
              <option value="">Escolha...</option>
              <option value="A">{p.equipeA}</option>
              <option value="B">{p.equipeB}</option>
            </select>
          </div>
          <Button type="submit" name="acao" value="wo" variant="outline" disabled={pendente}>
            Registrar W.O.
          </Button>
        </div>
      </div>

      {p.podeAnular && (
        <div className="space-y-2 rounded-lg border border-red-200 p-3">
          <p className="text-sm font-medium">Anular partida (só coordenador)</p>
          <div className="space-y-1">
            <Label htmlFor="motivo">Motivo</Label>
            <Input id="motivo" name="motivo" defaultValue={v("motivo")} placeholder="Ex.: equipe irregular, erro de súmula" />
          </div>
          <Button type="submit" name="acao" value="anular" variant="outline" disabled={pendente}>
            Anular partida
          </Button>
        </div>
      )}
    </form>
  );
}
