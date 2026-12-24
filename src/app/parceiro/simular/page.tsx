"use client";
import { useEffect, useState } from "react";
import { Cabecalho } from "@/components/cabecalho";
import { ResultadoSimulacao } from "@/components/resultado-simulacao";
import { useModoCliente } from "@/lib/fluxo";
import { FileText, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { cpfValido, mascaraCpf } from "@/lib/formato";
import type { Simulacao } from "@/lib/tipos";

export default function Simular() {
  const cliente = useModoCliente();
  const [autorizou, setAutorizou] = useState(false);
  const [cpf, setCpf] = useState("");
  const [erros, setErros] = useState<{ cpf?: string }>({});
  const [carregando, setCarregando] = useState(false);
  const [falha, setFalha] = useState("");
  const [sim, setSim] = useState<Simulacao>();
  // Mesa (16/12): "Novo pedido (reversão)" abre aqui com ?cpf=...&reversao=<contrato>; o pedido leva a marca na observação
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get("cpf");
    if (c && !cliente) setCpf(mascaraCpf(c));
  }, [cliente]);

  async function simular(e: React.FormEvent) {
    e.preventDefault();
    const novos: typeof erros = {};
    if (!cliente && !cpfValido(cpf)) novos.cpf = "Confira o CPF.";
    setErros(novos);
    if (Object.keys(novos).length) return;
    setCarregando(true);
    setFalha("");
    try {
      const r = await api.simular(cpf);
      setSim(r);
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível simular agora.");
    } finally {
      setCarregando(false);
    }
  }

  if (sim) {
    return (
      <>
        <Cabecalho titulo="Resultado da simulação" />
        <main className="mx-auto max-w-lg space-y-4 px-4 py-5 md:max-w-6xl md:px-8 md:py-8">
          <ResultadoSimulacao key={sim.id} sim={sim} onNova={() => setSim(undefined)} />
        </main>
      </>
    );
  }

  return (
    <>
      <Cabecalho titulo="Simular" />
      <main className={`mx-auto max-w-lg space-y-4 px-4 py-5 md:px-8 md:py-8 ${cliente ? "md:grid md:max-w-5xl md:grid-cols-[minmax(0,1fr)_340px] md:items-start md:gap-x-8 md:space-y-0" : "md:max-w-2xl"}`}>
        <div className="space-y-4 md:col-start-1">
        <div>
          <h1 className="text-xl font-bold text-titulo">{cliente ? "Simule o seu consignado" : "Nova simulação"}</h1>
          <p className="text-sm">{cliente ? "Consignado INSS. Veja as ofertas para o seu benefício, com todos os prazos." : "Consignado INSS. Informe o CPF do cliente para ver todos os prazos."}</p>
        </div>
        <form onSubmit={simular} className="space-y-4" noValidate>
          <Card className="space-y-4">
            {cliente ? (
              <label className="flex gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-marca" checked={autorizou} onChange={(e) => setAutorizou(e.target.checked)} />
                <span>Autorizo a Carrera Carneiro a consultar os dados do meu benefício no INSS para fazer esta simulação.</span>
              </label>
            ) : (
              <Campo rotulo="CPF do cliente" name="cpf" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00"
                value={cpf} onChange={(e) => setCpf(mascaraCpf(e.target.value))} erro={erros.cpf} />
            )}
          </Card>
          {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
          <Button type="submit" className="w-full" carregando={carregando} disabled={cliente && !autorizou}>{cliente ? "Ver minhas ofertas" : "Ver prazos"}</Button>
        </form>
        </div>
        {cliente && (
          // Desktop (21/12): o cliente vê o caminho todo ao lado; no celular fica embaixo
          <aside className="rounded-xl border border-borda bg-gelo p-5 md:col-start-2 md:row-start-1 md:p-6">
            <p className="font-bold text-titulo">Como funciona</p>
            <ol className="mt-4 space-y-4 text-sm">
              <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-marca" /><span><strong className="text-titulo">Autorize a consulta.</strong> Olhamos só os dados do benefício para calcular as ofertas.</span></li>
              <li className="flex gap-3"><Search className="mt-0.5 h-5 w-5 shrink-0 text-marca" /><span><strong className="text-titulo">Compare as ofertas.</strong> Você vê o valor e a parcela de cada prazo e escolhe a que cabe no bolso.</span></li>
              <li className="flex gap-3"><FileText className="mt-0.5 h-5 w-5 shrink-0 text-marca" /><span><strong className="text-titulo">Envie os documentos.</strong> Extrato do INSS e um documento com foto. Depois é só acompanhar aqui.</span></li>
            </ol>
          </aside>
        )}
      </main>
    </>
  );
}
