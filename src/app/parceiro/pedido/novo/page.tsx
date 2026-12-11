"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Camera, CheckCircle2, FileUp, Upload } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { Button, estilosBotao } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { ajustarOferta } from "@/lib/oferta";
import { celularValido, mascaraCelular, mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import type { DadosBancarios, DadosCliente, Oferta, Simulacao, TipoDocumento } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const PASSOS = ["Dados do cliente", "Conta para o crédito", "Documentos"];
const BANCOS = ["001 Banco do Brasil", "033 Santander", "104 Caixa", "237 Bradesco", "341 Itaú", "260 Nubank", "077 Inter", "756 Sicoob", "748 Sicredi"];

function Formulario() {
  const busca = useSearchParams();
  const prazo = Number(busca.get("prazo"));
  const valorPedido = Number(busca.get("valor")) || undefined;
  const [sim, setSim] = useState<Simulacao>();
  const [passo, setPasso] = useState(0);
  const [cliente, setCliente] = useState<DadosCliente>({ nome: "", nascimento: "", cep: "", endereco: "", numero: "" });
  const [banco, setBanco] = useState<DadosBancarios>({ recebimento: "", banco: "", agencia: "", conta: "", tipoConta: "CORRENTE", contaDoCliente: false });
  const [docs, setDocs] = useState<Record<TipoDocumento, string | undefined>>({ DOCUMENTO_PESSOAL: undefined, EXTRATO_INSS: undefined });
  const [obs, setObs] = useState("");
  const [celular, setCelular] = useState("");
  const ultimoCep = useRef("");
  const [cepBusca, setCepBusca] = useState<{ cep: string; estado: "" | "buscando" | "ok" | "erro" }>({ cep: "", estado: "" });
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState("");
  const [resultado, setResultado] = useState<{ protocolo: string; faltamDocumentos: TipoDocumento[] }>();

  useEffect(() => {
    const s = sessionStorage.getItem("portal:simulacao");
    if (s) {
      const x: Simulacao = JSON.parse(s);
      setSim(x);
      if (x.celular) setCelular(mascaraCelular(x.celular));
      const k = x.cadastro ?? {};
      const resto = [k.bairro, [k.cidade, k.uf].filter(Boolean).join("/")].filter(Boolean).join(" - ");
      setCliente((a) => ({
        ...a,
        nome: a.nome || k.nome || "",
        nascimento: a.nascimento || k.nascimento || "",
        cep: a.cep || k.cep || "",
        endereco: a.endereco || (k.endereco ? [k.endereco, resto].filter(Boolean).join(", ") : ""),
        numero: a.numero || k.numero || "",
        complemento: a.complemento || k.complemento || undefined,
      }));
      if (k.cep && k.cep.length === 8) {
        if (k.endereco) setCepBusca({ cep: k.cep, estado: "ok" });
        else {
          setCepBusca({ cep: k.cep, estado: "buscando" });
          api.cep(k.cep)
            .then((d) => {
              const linha = [d.endereco, [d.bairro, `${d.cidade}/${d.uf}`].filter(Boolean).join(" - ")].filter(Boolean).join(", ");
              setCliente((a) => ({ ...a, endereco: a.endereco || linha }));
              setCepBusca({ cep: k.cep!, estado: "ok" });
            })
            .catch(() => setCepBusca({ cep: k.cep!, estado: "erro" }));
        }
      }
      const meio = x.recebimento?.meio;
      if (meio) setBanco((b) => ({ ...b, recebimento: b.recebimento || meio }));
    }
  }, []);

  const base = sim?.ofertas.find((o) => o.prazo === prazo);
  const oferta: Oferta | undefined = base && valorPedido ? ajustarOferta(base, "credito", valorPedido) : base;

  if (!sim || !oferta) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10 text-center">
        <p className="mb-4">Faça uma simulação antes de emitir o pedido.</p>
        <Link href="/parceiro/simular" className={estilosBotao("acao")}>Ir para Simular</Link>
      </main>
    );
  }

  if (resultado) {
    return (
      <main className="mx-auto max-w-lg space-y-5 px-4 py-10 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-sucesso" />
        <div>
          <h1 className="text-2xl font-bold text-titulo">Pedido emitido</h1>
          <p className="mt-1">Número do pedido</p>
          <p className="text-xl font-bold tracking-wide text-marca">{resultado.protocolo}</p>
        </div>
        {resultado.faltamDocumentos.length > 0 && (
          <Card className="border-destaque/40 bg-destaque-suave text-left text-sm text-alerta-texto">
            <strong>Faltam documentos.</strong> O pedido fica em &quot;Aguardando documentos&quot; até você enviar{" "}
            {resultado.faltamDocumentos.map((t) => (t === "EXTRATO_INSS" ? "o extrato do INSS" : "o documento pessoal")).join(" e ")}.
          </Card>
        )}
        <div className="grid gap-3">
          <Link href={`/parceiro/pedidos`} className={estilosBotao("acao")}>Acompanhar pedido</Link>
          <Link href="/parceiro/simular" className={estilosBotao("secundario")}>Nova simulação</Link>
        </div>
      </main>
    );
  }

  const c = (k: keyof DadosCliente) => (e: React.ChangeEvent<HTMLInputElement>) => setCliente({ ...cliente, [k]: e.target.value });
  const b = (k: keyof DadosBancarios) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setBanco({ ...banco, [k]: e.target.value });

  const passoOk = [
    cliente.nome.trim().split(" ").length >= 2 && celularValido(celular) && cliente.nascimento && soDigitos(cliente.cep).length === 8 && cliente.endereco && cliente.numero,
    banco.recebimento === "CONTA" || (banco.recebimento === "CARTAO" && banco.banco && banco.agencia && banco.conta && banco.contaDoCliente),
    true,
  ][passo];

  function buscarCep(cep: string) {
    if (cep.length !== 8) return;
    if (cep === cepBusca.cep && cepBusca.estado === "buscando") return;
    // busca quando o CEP é novo, quando o endereço está vazio ou quando a busca anterior falhou
    if (cep === cepBusca.cep && cliente.endereco.trim() && cepBusca.estado !== "erro") return;
    const mesmo = cep === cepBusca.cep;
    ultimoCep.current = cep;
    setCepBusca({ cep, estado: "buscando" });
    api.cep(cep)
      .then((d) => {
        if (ultimoCep.current !== cep) return; // o parceiro já digitou outro CEP
        const linha = [d.endereco, [d.bairro, `${d.cidade}/${d.uf}`].filter(Boolean).join(" - ")].filter(Boolean).join(", ");
        // CEP novo troca o endereço inteiro; número e complemento eram do endereço antigo
        setCliente((atual) => ({ ...atual, endereco: linha, ...(mesmo ? {} : { numero: "", complemento: undefined }) }));
        setCepBusca({ cep, estado: "ok" });
      })
      .catch(() => { if (ultimoCep.current === cep) setCepBusca({ cep, estado: "erro" }); });
  }

  async function enviar() {
    setEnviando(true);
    setFalha("");
    let r;
    try {
      r = await api.emitirPedido({
      simulacaoId: sim!.id,
      celular: soDigitos(celular),
      prazo,
      valor: valorPedido,
      cliente,
      banco,
      documentos: (Object.keys(docs) as TipoDocumento[]).filter((t) => docs[t]),
      observacao: obs || undefined,
      });
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível emitir o pedido agora.");
      setEnviando(false);
      return;
    }
    sessionStorage.removeItem("portal:simulacao");
    setResultado(r);
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 py-4 md:max-w-2xl md:px-8 md:py-6">
      <Card className="flex items-center justify-between bg-gelo py-3">
        <div className="text-sm">
          <p className="font-bold text-titulo">{moeda(oferta.valorLiberado)}</p>
          <p>{oferta.prazo}x de {moeda(oferta.parcela)}</p>
        </div>
        <Link href="/parceiro/simular" className="text-sm font-semibold text-marca hover:underline">Trocar prazo</Link>
      </Card>

      <ol className="flex gap-2" aria-label="Etapas">
        {PASSOS.map((p, i) => (
          <li key={p} className="flex-1">
            <div className={cn("h-1.5 rounded-full", i <= passo ? "bg-marca" : "bg-borda")} />
            <p className={cn("mt-1.5 text-xs", i === passo ? "font-semibold text-titulo" : "text-texto/70")}>{i + 1}. {p}</p>
          </li>
        ))}
      </ol>

      {passo === 0 && (
        <Card className="space-y-4">
          <CardTitle>Dados do cliente</CardTitle>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="CPF" readOnly value={mascaraCpf(sim.cpf)} />
            <Campo rotulo="Celular do cliente" name="celular" type="tel" inputMode="tel" placeholder="(27) 99999-9999"
              value={celular} onChange={(e) => setCelular(mascaraCelular(e.target.value))}
              ajuda="Para onde vai o link de assinatura." />
          </div>
          {Object.keys(sim.cadastro ?? {}).length > 0 && (
            <p className="rounded-xl bg-bloco p-3 text-sm">Já preenchemos o que a consulta trouxe do INSS. Confira com o cliente e complete o que faltar.</p>
          )}
          <Campo rotulo="Nome completo" name="nome" autoComplete="off" value={cliente.nome} onChange={c("nome")}
            ajuda={sim.cadastro?.nome ? "Nome do INSS." : undefined} />
          <Campo rotulo="Data de nascimento" name="nascimento" type="date" value={cliente.nascimento} onChange={c("nascimento")} />
          <Campo rotulo="E-mail (opcional)" name="email" type="email" value={cliente.email ?? ""} onChange={c("email")} />
          <Campo rotulo="CEP" name="cep" inputMode="numeric" value={cliente.cep}
            onChange={(e) => {
              const cep = soDigitos(e.target.value).slice(0, 8);
              setCliente((atual) => ({ ...atual, cep }));
              buscarCep(cep);
            }}
            onBlur={() => buscarCep(cliente.cep)}
            ajuda={cepBusca.estado === "buscando" ? "Buscando o endereço..."
              : cepBusca.estado === "erro" ? "Não achamos esse CEP. Preencha o endereço à mão."
              : cepBusca.estado === "ok" && cepBusca.cep === cliente.cep && cepBusca.cep !== sim.cadastro?.cep ? "Endereço buscado pelo CEP. Confira a rua."
              : sim.cadastro?.cep && cliente.cep === sim.cadastro.cep ? "Do cadastro. Se mudar, o endereço é buscado pelo CEP." : "O endereço é preenchido pelo CEP."} />
          <Campo rotulo="Endereço" name="endereco" value={cliente.endereco} onChange={c("endereco")} />
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Número" name="numero" inputMode="numeric" value={cliente.numero} onChange={c("numero")} />
            <Campo rotulo="Complemento" name="complemento" value={cliente.complemento ?? ""} onChange={c("complemento")} />
          </div>
        </Card>
      )}

      {passo === 1 && (
        <Card className="space-y-4">
          <CardTitle>Conta para o crédito</CardTitle>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-titulo">Como o cliente recebe o benefício?</legend>
            <div className="grid grid-cols-2 gap-3">
              {([["CONTA", "Em conta"], ["CARTAO", "Cartão magnético"]] as const).map(([v, t]) => (
                <button key={v} type="button" onClick={() => setBanco({ ...banco, recebimento: v })}
                  className={cn("h-12 rounded-xl border text-sm font-semibold", banco.recebimento === v ? "border-marca bg-gelo text-marca" : "border-borda bg-white")}>
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          {sim.recebimento?.meio && (
            <p className="text-sm">
              Pelo INSS, o benefício é pago {sim.recebimento.meio === "CARTAO" ? "por cartão magnético" : "em conta"}
              {sim.recebimento.banco ? ` (banco ${sim.recebimento.banco})` : ""}. Já deixamos marcado.
            </p>
          )}
          {banco.recebimento === "CONTA" && (
            <p className="rounded-xl bg-bloco p-3 text-sm">
              O crédito vai obrigatoriamente na conta onde o cliente recebe o benefício. Conferimos pelo extrato do INSS,
              não precisa preencher os dados bancários.
            </p>
          )}
          {banco.recebimento === "CARTAO" && (<>
          <p className="text-sm">Informe a conta para o crédito, no nome e no CPF do titular do benefício.</p>
          <div className="space-y-1.5">
            <label htmlFor="banco" className="block text-sm font-medium text-titulo">Banco</label>
            <select id="banco" value={banco.banco} onChange={b("banco")}
              className="h-12 w-full rounded-xl border border-borda bg-white px-3 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20">
              <option value="">Selecione</option>
              {BANCOS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Agência" name="agencia" inputMode="numeric" value={banco.agencia} onChange={b("agencia")} />
            <Campo rotulo="Conta com dígito" name="conta" value={banco.conta} onChange={b("conta")} />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-titulo">Tipo de conta</legend>
            <div className="grid grid-cols-2 gap-3">
              {(["CORRENTE", "POUPANCA"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setBanco({ ...banco, tipoConta: t })}
                  className={cn("h-12 rounded-xl border text-sm font-semibold", banco.tipoConta === t ? "border-marca bg-gelo text-marca" : "border-borda bg-white")}>
                  {t === "CORRENTE" ? "Corrente" : "Poupança"}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex gap-3 rounded-xl bg-bloco p-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5 accent-marca" checked={banco.contaDoCliente}
              onChange={(e) => setBanco({ ...banco, contaDoCliente: e.target.checked })} />
            A conta está no nome e no CPF do cliente.
          </label>
          </>)}
        </Card>
      )}

      {passo === 2 && (
        <div className="space-y-3">
          {([
            ["DOCUMENTO_PESSOAL", "Documento pessoal", "RG ou CNH, frente e verso"],
            ["EXTRATO_INSS", "Extrato do INSS", "Extrato de pagamento ou do empréstimo (Meu INSS)"],
          ] as const).map(([tipo, titulo, ajuda]) => (
            <Card key={tipo} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle>{titulo}</CardTitle>
                  <p className="text-sm">{ajuda}</p>
                </div>
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", docs[tipo] ? "bg-sucesso-suave text-sucesso-texto" : "bg-bloco text-texto")}>
                  {docs[tipo] ? "Enviado" : "Pendente"}
                </span>
              </div>
              {docs[tipo] ? (
                <p className="flex items-center gap-2 rounded-lg bg-bloco p-2.5 text-sm"><FileUp className="h-4 w-4 text-marca" /> {docs[tipo]}</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {[["Tirar foto", Camera, "environment"], ["Enviar arquivo", Upload, undefined]].map(([rot, Icone, captura]) => {
                    const I = Icone as typeof Camera;
                    return (
                      <label key={rot as string} className={estilosBotao("secundario", "cursor-pointer text-sm")}>
                        <I className="h-4 w-4" /> {rot as string}
                        <input type="file" accept="image/*,application/pdf" capture={captura as "environment" | undefined} className="sr-only"
                          onChange={(e) => e.target.files?.[0] && setDocs({ ...docs, [tipo]: e.target.files[0].name })} />
                      </label>
                    );
                  })}
                </div>
              )}
            </Card>
          ))}
          <Card className="space-y-1.5">
            <label htmlFor="obs" className="block text-sm font-medium text-titulo">Observação (opcional)</label>
            <textarea id="obs" rows={3} value={obs} onChange={(e) => setObs(e.target.value)}
              className="w-full rounded-xl border border-borda p-3 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20" />
          </Card>
          <p className="text-xs text-texto/80">Pode enviar o pedido mesmo com documento pendente e mandar depois pelo detalhe do pedido.</p>
        </div>
      )}

      {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
      <div className="flex gap-3 pt-1">
        {passo > 0 && <Button variante="secundario" className="flex-1" onClick={() => setPasso(passo - 1)}>Voltar</Button>}
        {passo < 2 ? (
          <Button className="flex-[2]" disabled={!passoOk} onClick={() => setPasso(passo + 1)}>Continuar</Button>
        ) : (
          <Button className="flex-[2]" carregando={enviando} onClick={enviar}>Enviar pedido</Button>
        )}
      </div>
    </main>
  );
}

export default function EmitirPedido() {
  return (
    <>
      <Cabecalho titulo="Emitir pedido" voltar="/parceiro/simular" />
      <Suspense>
        <Formulario />
      </Suspense>
    </>
  );
}
