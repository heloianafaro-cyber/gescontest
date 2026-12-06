import { horaBahia, textoResultado } from "@/modules/publico/formato";
import type { JogoPublico } from "@/modules/publico/consultas";
import { corOposta, rotuloCor, type CorJudogi } from "@/modules/torneios/judogi";

// RN321: a cor do judogi aparece como bolinha e como texto (não depende só da cor para ser entendida).
function Judogi({ cor }: { cor: string }) {
  return (
    <span className="ml-1 whitespace-nowrap text-xs text-muted-foreground">
      <span
        aria-hidden
        className={`mr-1 inline-block size-2.5 rounded-full border align-middle ${cor === "AZUL" ? "border-blue-800 bg-blue-600" : "border-gray-500 bg-white"}`}
      />
      {rotuloCor(cor)}
    </span>
  );
}

// Uma linha de jogo nas páginas públicas: horário, local, modalidade, confronto e resultado (RN215, RN217).
export function JogoLinha({ jogo, mostrarModalidade = true }: { jogo: JogoPublico; mostrarModalidade?: boolean }) {
  const r = textoResultado(jogo.resultado);
  const corA = jogo.corJudogiA ?? null;
  const corB = corA ? corOposta(corA as CorJudogi) : null;
  const venceuA = jogo.resultado.status === "ENCERRADA" && (jogo.resultado.placarA ?? 0) > (jogo.resultado.placarB ?? 0);
  const venceuB = jogo.resultado.status === "ENCERRADA" && (jogo.resultado.placarB ?? 0) > (jogo.resultado.placarA ?? 0);
  return (
    <li className="grid gap-x-4 gap-y-1 border-b py-2 text-sm sm:grid-cols-[6rem_1fr_auto]">
      <div className="text-muted-foreground">
        <p className="font-medium text-foreground">{jogo.dataHora ? horaBahia(jogo.dataHora) : "A definir"}</p>
        <p>{jogo.local ?? ""}</p>
      </div>
      <div className="space-y-0.5">
        {mostrarModalidade && (
          <p className="text-xs text-muted-foreground">
            {jogo.modalidade} · {jogo.torneio}
            {jogo.fase ? ` · ${jogo.fase}` : ""}
          </p>
        )}
        <p>
          <span className={venceuA ? "font-semibold" : ""}>{jogo.equipeA}</span>
          {corA && <Judogi cor={corA} />}
          <span className="px-2 text-muted-foreground">×</span>
          <span className={venceuB ? "font-semibold" : ""}>{jogo.equipeB}</span>
          {corB && <Judogi cor={corB} />}
        </p>
      </div>
      <div className="sm:text-right">
        <p className="font-medium">{r.principal}</p>
        {r.detalhe && <p className="text-xs text-muted-foreground">{r.detalhe}</p>}
      </div>
    </li>
  );
}
