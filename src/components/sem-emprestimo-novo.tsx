import { ArrowRightLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { moeda } from "@/lib/formato";
import type { AnaliseMotor } from "@/lib/tipos";

/** Benefícios que o motor analisou. Ele usa o de maior margem como referência; o parceiro só confere. */
export function BeneficiosAnalisados({ analise }: { analise?: AnaliseMotor }) {
  const bs = analise?.beneficios ?? [];
  if (bs.length < 2) return null;
  return (
    <div className="rounded-xl bg-bloco p-3 text-sm">
      <p className="mb-1 font-semibold text-titulo">O cliente tem {bs.length} benefícios. O motor analisou os dois:</p>
      <ul className="space-y-0.5">
        {bs.map((b, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>{b.especie}{b.papel === "REF" ? " (referência)" : ""}</span>
            <span className="tabular-nums">margem {moeda(b.margem)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Sem empréstimo novo: mostra o caminho que o motor indicou em vez de encerrar. */
export function SemEmprestimoNovo({ analise, onAnalise }: { analise?: AnaliseMotor; onAnalise: () => void }) {
  const caminho = analise?.caminho ?? "SEM_OPCAO";
  if (caminho === "PORTABILIDADE" || caminho === "EXTRATO") {
    const troco = analise?.trocoPortabilidade;
    return (
      <div className="grid gap-4 md:grid-cols-[1fr_320px] md:gap-6">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-marca" />
            <p className="font-bold text-titulo">
              {troco ? `Portabilidade com troco de até ${moeda(troco)}` : "Cliente com contratos ativos: análise pelo extrato"}
            </p>
          </div>
          <p className="text-sm">
            Não há margem para empréstimo novo agora, mas o cliente tem contratos que podem ser trazidos.
            Com o extrato do INSS, a mesa analisa <strong>portabilidade</strong> e <strong>refinanciamento</strong> e confirma o valor.
          </p>
          {troco && analise?.bancoPortabilidade && (
            <p className="text-xs text-texto/80">Estimativa da consulta, banco {analise.bancoPortabilidade}. O valor final sai da análise do extrato.</p>
          )}
          <BeneficiosAnalisados analise={analise} />
        </Card>
        <Card className="space-y-3 md:self-start">
          <p className="font-semibold text-titulo">Próximo passo</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Gere com o cliente o extrato de empréstimos no Meu INSS (de hoje).</li>
            <li>Envie aqui. O motor lê e refaz a análise.</li>
            <li>A mesa confirma a portabilidade ou o refin e você acompanha em Pedidos.</li>
          </ol>
          <Button className="w-full" onClick={onAnalise}><FileText className="h-4 w-4" /> Enviar extrato para análise</Button>
        </Card>
      </div>
    );
  }
  return (
    <Card className="space-y-2">
      <p className="font-bold text-titulo">Sem empréstimo novo para este cliente hoje</p>
      <p className="text-sm">{analise?.motivo || "A consulta não encontrou margem para um contrato novo nem portabilidade agora."}</p>
      <BeneficiosAnalisados analise={analise} />
    </Card>
  );
}
