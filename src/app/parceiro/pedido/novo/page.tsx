"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { EnvioDocumento } from "@/components/envio-documento";
import { useDocumentos } from "@/lib/use-documentos";
import { Cabecalho } from "@/components/cabecalho";
import { Button, estilosBotao } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { ajustarOferta } from "@/lib/oferta";
import { celularValido, mascaraCelular, mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import type { ConfirmacaoOferta, DadosBancarios, DadosCliente, Oferta, Simulacao, TipoDocumento } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const PASSOS = ["Extrato", "Dados do cliente", "Conta para o crédito", "Documento com foto"];
const titulo = (t: string) => t.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m) => m.toUpperCase()).replace(/ (Da|De|Do|Das|Dos|E) /g, (m) => m.toLowerCase());
const BANCOS = ["001 Banco do Brasil", "033 Santander", "104 Caixa", "237 Bradesco", "341 Itaú", "260 Nubank", "077 Inter", "756 Sicoob", "748 Sicredi"];

function Formulario() {
  const busca = useSearchParams();
  const prazo = Number(busca.get("prazo"));
  const valorPedido = Number(busca.get("valor")) || undefined;
  const [sim, setSim] = useState<Simulacao>();
  const [passo, setPasso] = useState(0);
  const [cliente, setCliente] = useState<DadosCliente>({ nome: "", nascimento: "", cep: "", endereco: "", numero: "" });
  const [banco, setBanco] = useState<DadosBancarios>({ recebimento: "", banco: "", agencia: "", conta: "", tipoConta: "CORRENTE", contaDoCliente: false });
  const [obs, setObs] = useState("");
  const [celular, setCelular] = useState("");
  const ultimoCep = useRef("");
  const [cepBusca, setCepBusca] = useState<{ cep: string; estado: "" | "buscando" | "ok" | "erro" }>({ cep: "", estado: "" });
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState("");
  const [resultado, setResultado] = useState<{ protocolo: string; faltamDocumentos: TipoDocumento[] }>();
  const alvo = sim ? { simulacaoId: sim.id } : undefined;
  const { status, recarregar } = useDocumentos(alvo);
  const cadMotor = status?.cadastro;

  // OCR do extrato + bureau (cadastro-dados do motor): completa o que ainda está vazio
  useEffect(() => {
    if (!cadMotor) return;
    const nome = cadMotor.nome ? (cadMotor.nome === cadMotor.nome.toUpperCase() ? titulo(cadMotor.nome) : cadMotor.nome) : "";
    setCliente((a) => ({ ...a, nome: a.nome || nome, nascimento: a.nascimento || cadMotor.nascimento || "" }));
    const meio = cadMotor.recebeCartao ? "CARTAO" : cadMotor.contaBeneficio ? "CONTA" : "";
    if (meio) setBanco((b) => ({ ...b, recebimento: b.recebimento || meio }));
  }, [cadMotor]);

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
  const previa: Oferta | undefined = base && valorPedido ? ajustarOferta(base, "credito", valorPedido) : base;
  // a simulação é a prévia; com o extrato o motor refaz a oferta e ela vale (pedido menor que o confirmado fica como pedido)
  const conf = status?.confirmacao;
  const confirmada = conf?.estado === "CONFIRMADA" && conf.oferta ? conf.oferta : undefined;
  const oferta: Oferta | undefined = confirmada
    ? (valorPedido && valorPedido < confirmada.valorLiberado ? ajustarOferta(confirmada, "credito", valorPedido) : confirmada)
    : previa;

  if (!sim || !oferta || !previa) {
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
          {sim.analise?.portabilidade && (
            <Link href="/parceiro/pedido/analise" className={estilosBotao("secundario")}>
              Pedir também a portabilidade ({moeda(sim.analise.portabilidade.troco)} de troco)
            </Link>
          )}
          <Link href="/parceiro/simular" className={estilosBotao("secundario")}>Nova simulação</Link>
        </div>
      </main>
    );
  }

  const c = (k: keyof DadosCliente) => (e: React.ChangeEvent<HTMLInputElement>) => setCliente({ ...cliente, [k]: e.target.value });
  const b = (k: keyof DadosBancarios) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setBanco({ ...banco, [k]: e.target.value });

  const docs = status?.docs ?? {};
  const extratoOk = ["LIDO", "RECEBIDO"].includes(docs.EXTRATO?.estado ?? "")
    && (!conf || conf.estado === "CONFIRMADA" || conf.estado === "CONFERENCIA");
  const cartaoOk = !!docs.CARTAO_BENEFICIO && docs.CARTAO_BENEFICIO.estado !== "RECUSADO";
  const identidadeOk = [docs.RG, docs.CNH].some((d) => d && d.estado !== "RECUSADO");
  const passoOk = [
    extratoOk,
    cliente.nome.trim().split(" ").length >= 2 && celularValido(celular) && cliente.nascimento && soDigitos(cliente.cep).length === 8 && cliente.endereco && cliente.numero,
    banco.recebimento === "CONTA" || (banco.recebimento === "CARTAO" && banco.banco && banco.agencia && banco.conta && banco.contaDoCliente && cartaoOk),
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
      prazo: oferta!.prazo,
      valor: confirmada ? oferta!.valorLiberado : valorPedido,
      cliente,
      banco,
      documentos: [...(extratoOk ? ["EXTRATO_INSS" as const] : []), ...(identidadeOk ? ["DOCUMENTO_PESSOAL" as const] : [])],
      observacao: obs || undefined,
      });
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível emitir o pedido agora.");
      setEnviando(false);
      return;
    }
    if (!sim?.analise?.portabilidade) sessionStorage.removeItem("portal:simulacao");   // com portabilidade, o parceiro ainda pode pedir
    setResultado(r);
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 py-4 md:max-w-2xl md:px-8 md:py-6">
      <Card className="flex items-center justify-between bg-gelo py-3">
        <div className="text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-texto/70">{confirmada ? "Confirmada pelo extrato" : "Prévia da simulação"}</p>
          <p className="font-bold text-titulo">{moeda(oferta.valorLiberado)}</p>
          <p>{oferta.prazo}x de {moeda(oferta.parcela)}{oferta.banco ? ` · ${oferta.banco}` : ""}</p>
        </div>
        {!confirmada && <Link href="/parceiro/simular" className="text-sm font-semibold text-marca hover:underline">Trocar prazo</Link>}
      </Card>

      <ol className="flex gap-2" aria-label="Etapas">
        {PASSOS.map((p, i) => (
          <li key={p} className="flex-1">
            <div className={cn("h-1.5 rounded-full", i <= passo ? "bg-marca" : "bg-borda")} />
            <p className={cn("mt-1.5 text-xs", i === passo ? "font-semibold text-titulo" : "text-texto/70")}>{i + 1}. {p}</p>
          </li>
        ))}
      </ol>

      {passo === 0 && alvo && (
        <div className="space-y-3">
          <EnvioDocumento alvo={alvo} tipo="EXTRATO" titulo="Extrato do INSS" rotuloBotao="Enviar extrato" situacao={docs.EXTRATO} onEnviado={recarregar}
            ajuda={<>Envie o <strong>Histórico de Empréstimo Consignado</strong> emitido <strong>hoje</strong> no Meu INSS (PDF).
              A leitura do extrato preenche o cadastro e a conta do benefício. Extrato de pagamento ou de outro dia é recusado.</>} />
          {docs.EXTRATO?.estado === "LIDO" && cadMotor?.nome && (
            <p className="rounded-xl bg-bloco p-3 text-sm">Pelo cadastro, este CPF é de <strong>{titulo(cadMotor.nome)}</strong>. Confira se é o seu cliente antes de continuar.</p>
          )}
          {conf && conf.estado !== "SEM_EXTRATO" && docs.EXTRATO?.estado !== "LENDO" && (
            <ConfirmacaoDaOferta conf={conf} previa={previa} oferta={oferta} />
          )}
        </div>
      )}

      {passo === 1 && (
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

      {passo === 2 && (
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
            <div className="space-y-1 rounded-xl bg-bloco p-3 text-sm">
              <p>O crédito vai obrigatoriamente na conta onde o cliente recebe o benefício, conferida pelo extrato. Não precisa preencher dados bancários.</p>
              {cadMotor?.contaBeneficio && (
                <p className="font-semibold text-titulo">
                  Conta do benefício: banco {cadMotor.contaBeneficio.banco}
                  {cadMotor.contaBeneficio.agencia ? ` · agência ${cadMotor.contaBeneficio.agencia}` : ""}
                  {cadMotor.contaBeneficio.conta ? ` · conta ${cadMotor.contaBeneficio.conta}` : ""}
                </p>
              )}
            </div>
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
          {alvo && (
            <EnvioDocumento alvo={alvo} tipo="CARTAO_BENEFICIO" titulo="Foto do cartão do benefício" rotuloBotao="Enviar foto do cartão" situacao={docs.CARTAO_BENEFICIO}
              onEnviado={recarregar} extra={{ celular: soDigitos(celular), nome: cliente.nome }}
              ajuda="Obrigatória quando o benefício é pago por cartão magnético. Foto da frente do cartão, com o nome legível." />
          )}
          </>)}
        </Card>
      )}

      {passo === 3 && alvo && (
        <div className="space-y-3">
          <EnvioDocumento alvo={alvo} tipo={docs.CNH && !docs.RG ? "CNH" : "RG"} escolherIdentidade rotuloBotao="Enviar documento" titulo="Documento com foto"
            situacao={docs.RG ?? docs.CNH} onEnviado={recarregar} extra={{ celular: soDigitos(celular), nome: cliente.nome }}
            ajuda="RG ou CNH do cliente, frente e verso." />
          <Card className="space-y-1.5">
            <label htmlFor="obs" className="block text-sm font-medium text-titulo">Observação (opcional)</label>
            <textarea id="obs" rows={3} value={obs} onChange={(e) => setObs(e.target.value)}
              className="w-full rounded-xl border border-borda p-3 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20" />
          </Card>
          {!identidadeOk && <p className="text-xs text-texto/80">Pode emitir o pedido sem o documento com foto e mandar depois pelo detalhe do pedido.</p>}
        </div>
      )}

      {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
      <div className="flex gap-3 pt-1">
        {passo > 0 && <Button variante="secundario" className="flex-1" onClick={() => setPasso(passo - 1)}>Voltar</Button>}
        {passo < 3 ? (
          <Button className="flex-[2]" disabled={!passoOk} onClick={() => setPasso(passo + 1)}>Continuar</Button>
        ) : (
          <Button className="flex-[2]" carregando={enviando} onClick={enviar}>Enviar pedido</Button>
        )}
      </div>
    </main>
  );
}

/** Oferta refeita pelo motor com o extrato, lado a lado com a prévia da simulação. */
function ConfirmacaoDaOferta({ conf, previa, oferta }: { conf: ConfirmacaoOferta; previa: Oferta; oferta: Oferta }) {
  if (conf.estado === "PROCESSANDO") {
    return <Card className="flex items-center gap-3 text-sm"><Loader2 className="h-5 w-5 animate-spin text-marca" /> Refazendo a oferta com o extrato...</Card>;
  }
  if (conf.estado === "SEM_EMPRESTIMO_NOVO") {
    return (
      <div className="space-y-2">
        <p role="alert" className="rounded-xl bg-erro-suave p-3 text-sm text-erro">{conf.mensagem}</p>
        <Link href="/parceiro/pedido/analise" className={cn(estilosBotao("secundario"), "w-full")}>Pedir análise de portabilidade e refin</Link>
      </div>
    );
  }
  if (conf.estado === "CONFERENCIA") {
    return <p className="rounded-xl border border-destaque/40 bg-destaque-suave p-3 text-sm text-alerta-texto">{conf.mensagem}</p>;
  }
  const dif = Math.round((oferta.valorLiberado - previa.valorLiberado) * 100) / 100;
  const igual = Math.abs(dif) < 1 && oferta.prazo === previa.prazo;
  const linha = (rotulo: string, o: Oferta, forte?: boolean) => (
    <div className={cn("flex items-baseline justify-between gap-3", forte ? "text-titulo" : "text-texto/80")}>
      <span className="text-sm">{rotulo}</span>
      <span className={cn("text-right text-sm", forte && "font-bold")}>{moeda(o.valorLiberado)} em {o.prazo}x de {moeda(o.parcela)}{o.banco ? ` · ${o.banco}` : ""}</span>
    </div>
  );
  return (
    <Card className="space-y-2">
      <CardTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-sucesso" /> Oferta confirmada pelo extrato</CardTitle>
      {linha("Prévia", previa)}
      {linha("Com o extrato", oferta, true)}
      <p className={cn("rounded-lg p-2 text-sm", igual ? "bg-bloco" : dif < 0 ? "bg-destaque-suave text-alerta-texto" : "bg-sucesso-suave text-sucesso-texto")}>
        {igual ? "Igual à prévia." : dif < 0 ? `${moeda(-dif)} a menos que a prévia. Avise o cliente antes de seguir.` : dif > 0 ? `${moeda(dif)} a mais que a prévia.` : `Mesmo valor, prazo diferente da prévia.`}
        {conf.margemExtrato && conf.margemPrevia && Math.abs(conf.margemExtrato - conf.margemPrevia) >= 1
          ? ` Margem pelo extrato: ${moeda(conf.margemExtrato)} (na prévia, ${moeda(conf.margemPrevia)}).` : ""}
      </p>
      <p className="text-xs text-texto/80">O pedido sai com a oferta confirmada.</p>
    </Card>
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
