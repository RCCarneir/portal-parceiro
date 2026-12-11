"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShieldCheck } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { celularValido, cpfOculto, cpfValido, mascaraCelular, mascaraCpf, moeda } from "@/lib/formato";
import type { Simulacao } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export default function Simular() {
  const router = useRouter();
  const [cpf, setCpf] = useState("");
  const [celular, setCelular] = useState("");
  const [consentiu, setConsentiu] = useState(false);
  const [erros, setErros] = useState<{ cpf?: string; celular?: string; consent?: string }>({});
  const [carregando, setCarregando] = useState(false);
  const [falha, setFalha] = useState("");
  const [sim, setSim] = useState<Simulacao>();
  const [escolhido, setEscolhido] = useState<number>();

  async function simular(e: React.FormEvent) {
    e.preventDefault();
    const novos: typeof erros = {};
    if (!cpfValido(cpf)) novos.cpf = "Confira o CPF.";
    if (!celularValido(celular)) novos.celular = "Informe o celular com DDD.";
    if (!consentiu) novos.consent = "O cliente precisa autorizar a consulta.";
    setErros(novos);
    if (Object.keys(novos).length) return;
    setCarregando(true);
    setFalha("");
    try {
      const r = await api.simular(cpf, celular);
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
        <main className="mx-auto max-w-lg space-y-4 px-4 py-5">
          <Card className="flex items-center justify-between bg-gelo">
            <div>
              <p className="text-xs font-medium">Cliente · CPF {cpfOculto(sim.cpf)}</p>
              <p className="text-lg font-bold text-titulo">Parcela de até {moeda(sim.margemDisponivel)}</p>
            </div>
            <Button variante="fantasma" className="h-10 px-3 text-sm" onClick={() => setSim(undefined)}>Trocar</Button>
          </Card>
          {sim.ofertas.length === 0 ? (
            <Card className="space-y-2">
              <p className="font-bold text-titulo">Sem empréstimo novo para este cliente hoje</p>
              <p className="text-sm">
                A consulta não encontrou margem para um contrato novo agora. Nossa equipe pode avaliar outras opções,
                como a portabilidade. Fale com a Carrera Carneiro informando o celular do cliente.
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
      <main className="mx-auto max-w-lg space-y-4 px-4 py-5">
        <div>
          <h1 className="text-xl font-bold text-titulo">Nova simulação</h1>
          <p className="text-sm">Consignado INSS. Informe os dados do cliente para ver todos os prazos.</p>
        </div>
        <form onSubmit={simular} className="space-y-4" noValidate>
          <Card className="space-y-4">
            <Campo rotulo="CPF do cliente" name="cpf" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00"
              value={cpf} onChange={(e) => setCpf(mascaraCpf(e.target.value))} erro={erros.cpf} />
            <Campo rotulo="Celular do cliente" name="celular" type="tel" inputMode="tel" placeholder="(27) 99999-9999"
              value={celular} onChange={(e) => setCelular(mascaraCelular(e.target.value))} erro={erros.celular} />
          </Card>
          <label className={cn("flex gap-3 rounded-xl border bg-white p-4 text-sm", erros.consent ? "border-erro" : "border-borda")}>
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-marca" checked={consentiu} onChange={(e) => setConsentiu(e.target.checked)} />
            <span>
              O cliente está presente e autoriza a Carrera Carneiro a consultar os dados do benefício INSS e a entrar em contato pelo celular informado.
              {erros.consent && <span className="mt-1 block text-erro">{erros.consent}</span>}
            </span>
          </label>
          {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
          <Button type="submit" className="w-full" carregando={carregando}>Ver prazos</Button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-texto/80">
            <ShieldCheck className="h-4 w-4 text-sucesso" /> Dados protegidos. O CPF não fica visível no portal.
          </p>
        </form>
      </main>
    </>
  );
}
