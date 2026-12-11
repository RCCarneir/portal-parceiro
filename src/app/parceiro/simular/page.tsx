"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { cpfValido, mascaraCpf, moeda } from "@/lib/formato";
import type { Simulacao } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export default function Simular() {
  const router = useRouter();
  const [cpf, setCpf] = useState("");
  const [erros, setErros] = useState<{ cpf?: string }>({});
  const [carregando, setCarregando] = useState(false);
  const [falha, setFalha] = useState("");
  const [sim, setSim] = useState<Simulacao>();
  const [escolhido, setEscolhido] = useState<number>();

  async function simular(e: React.FormEvent) {
    e.preventDefault();
    const novos: typeof erros = {};
    if (!cpfValido(cpf)) novos.cpf = "Confira o CPF.";
    setErros(novos);
    if (Object.keys(novos).length) return;
    setCarregando(true);
    setFalha("");
    try {
      const r = await api.simular(cpf);
      setSim(r);
      setEscolhido(r.ofertas[0]?.prazo);
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível simular agora.");
    } finally {
      setCarregando(false);
    }
  }

  function emitir() {
    if (!sim || !escolhido) return;
    sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
    router.push(`/parceiro/pedido/novo?prazo=${escolhido}`);
  }

  if (sim) {
    return (
      <>
        <Cabecalho titulo="Prazos disponíveis" />
        <main className="mx-auto max-w-lg space-y-4 px-4 py-5 md:max-w-2xl md:px-8 md:py-8">
          <Card className="flex items-center justify-between bg-gelo">
            <div>
              <p className="text-xs font-medium">Cliente · CPF {mascaraCpf(sim.cpf)}</p>
              <p className="text-lg font-bold text-titulo">Parcela de até {moeda(sim.margemDisponivel)}</p>
            </div>
            <Button variante="fantasma" className="h-10 px-3 text-sm" onClick={() => setSim(undefined)}>Trocar</Button>
          </Card>
          {sim.ofertas.length === 0 ? (
            <Card className="space-y-2">
              <p className="font-bold text-titulo">Sem empréstimo novo para este cliente hoje</p>
              <p className="text-sm">
                A consulta não encontrou margem para um contrato novo agora. Nossa equipe pode avaliar outras opções,
                como a portabilidade. Fale com a Carrera Carneiro informando o CPF do cliente.
              </p>
            </Card>
          ) : (
          <>
          <p className="text-sm">Mostre os prazos ao cliente e toque no escolhido.</p>
          <ul className="space-y-2" role="radiogroup" aria-label="Prazos">
            {sim.ofertas.map((o) => {
              const ativo = o.prazo === escolhido;
              return (
                <li key={o.prazo}>
                  <button
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => setEscolhido(o.prazo)}
                    className={cn(
                      "flex w-full items-center gap-4 rounded-xl border bg-white p-4 text-left transition-colors",
                      ativo ? "border-marca ring-2 ring-marca/20" : "border-borda hover:border-marca/40",
                    )}
                  >
                    <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", ativo ? "border-marca bg-marca text-white" : "border-borda")}>
                      {ativo && <Check className="h-4 w-4" strokeWidth={3} />}
                    </span>
                    <span className="flex-1">
                      <span className="block text-2xl font-bold text-titulo">{moeda(o.valorLiberado)}</span>
                      <span className="block text-sm">{o.prazo}x de {moeda(o.parcela)}{o.taxaMensal != null ? ` · ${o.taxaMensal.toFixed(2).replace(".", ",")}% a.m.` : ""}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-texto/80">Valores de referência, sujeitos à análise e à aprovação do banco.</p>
          <Button className="w-full" onClick={emitir}>Emitir pedido com {escolhido} meses</Button>
          </>
          )}
        </main>
      </>
    );
  }

  return (
    <>
      <Cabecalho titulo="Simular" />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-5 md:max-w-2xl md:px-8 md:py-8">
        <div>
          <h1 className="text-xl font-bold text-titulo">Nova simulação</h1>
          <p className="text-sm">Consignado INSS. Informe o CPF do cliente para ver todos os prazos.</p>
        </div>
        <form onSubmit={simular} className="space-y-4" noValidate>
          <Card className="space-y-4">
            <Campo rotulo="CPF do cliente" name="cpf" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00"
              value={cpf} onChange={(e) => setCpf(mascaraCpf(e.target.value))} erro={erros.cpf} />
          </Card>
          {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
          <Button type="submit" className="w-full" carregando={carregando}>Ver prazos</Button>
        </form>
      </main>
    </>
  );
}
