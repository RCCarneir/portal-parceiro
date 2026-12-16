"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { ComoFazer } from "@/components/como-fazer";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { EnvioDocumento } from "@/components/envio-documento";
import { useDocumentos } from "@/lib/use-documentos";
import { Cabecalho } from "@/components/cabecalho";
import { LinkFluxo } from "@/lib/fluxo";
import { Button, estilosBotao } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { ajustarOferta } from "@/lib/oferta";
import { celularValido, mascaraCelular, mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import type { ConfirmacaoOferta, DadosBancarios, DadosCliente, LinhaSelecionada, Oferta, Simulacao, SituacaoDocumento, TipoDocumento } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const PASSOS = ["Extrato", "Documento com foto", "Dados e conta"];   // Carrera 12/12: documentos primeiro, o OCR preenche
const titulo = (t: string) => t.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m) => m.toUpperCase()).replace(/ (Da|De|Do|Das|Dos|E) /g, (m) => m.toLowerCase());
const BANCOS = ["001 Banco do Brasil", "033 Santander", "104 Caixa", "237 Bradesco", "341 Itaú", "260 Nubank", "077 Inter", "756 Sicoob", "748 Sicredi",
  "041 Banrisul", "070 BRB", "389 Mercantil", "623 Pan", "336 C6", "290 PagBank", "323 Mercado Pago", "380 PicPay", "212 Original", "422 Safra", "655 Neon"];
const emailValido = (e?: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((e ?? "").trim());

function Formulario() {
  const busca = useSearchParams();
  const prazo = Number(busca.get("prazo"));
  const valorPedido = Number(busca.get("valor")) || undefined;
  const modoLinhas = busca.get("linhas") === "1";
  // MULTI-NB: o que foi marcado na simulação (uma linha por benefício e produto)
  const [selecao, setSelecao] = useState<{ linhas: LinhaSelecionada[]; resumo: { tipo: string; beneficio: string; rotulo: string; valor: number; detalhe: string }[] }>();
  const [bancos, setBancos] = useState<Record<string, DadosBancarios>>({});
  const [sim, setSim] = useState<Simulacao>();
  const [passo, setPasso] = useState(0);
  const [cliente, setCliente] = useState<DadosCliente>({ nome: "", nascimento: "", cep: "", endereco: "", numero: "" });
  const [banco, setBanco] = useState<DadosBancarios>({ recebimento: "", banco: "", agencia: "", conta: "", tipoConta: "CORRENTE", contaDoCliente: false });
  const [obs, setObs] = useState("");
  const [celular, setCelular] = useState("");
  const ultimoCep = useRef("");
  // Reversão aberta pela Mesa (16/12): motivo e anotação vêm da Mesa; vale só para o mesmo CPF e por 2 horas
  const [reversao, setReversao] = useState<{ contrato: string; motivo: string; nota: string; rotulo: string }>();
  useEffect(() => {
    if (!sim) return;
    try {
      const r = JSON.parse(localStorage.getItem("mesa:reversao") || "null");
      if (r && r.cpf === sim.cpf && Date.now() - r.em < 2 * 3600e3) setReversao(r); else setReversao(undefined);
    } catch { setReversao(undefined); }
  }, [sim]);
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
    const ja = cadMotor.jaTemos ?? {};
    setCliente((a) => {
      const n = { ...a };
      for (const [k, v] of Object.entries(ja)) if (v && !n[k as keyof DadosCliente]) (n as unknown as Record<string, string>)[k] = k === "naturalidadeUf" || k === "ufRg" ? String(v).toUpperCase().slice(0, 2) : String(v);
      return n;
    });
    const meio = cadMotor.recebeCartao ? "CARTAO" : cadMotor.contaBeneficio ? "CONTA" : "";
    if (meio) setBanco((b) => ({ ...b, recebimento: b.recebimento || meio }));
  }, [cadMotor]);

  useEffect(() => {
    const l = modoLinhas ? sessionStorage.getItem("portal:linhas") : null;
    if (l) setSelecao(JSON.parse(l));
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
    }
  }, [modoLinhas]);

  const base = sim?.ofertas.find((o) => o.prazo === prazo);
  const previa: Oferta | undefined = base && valorPedido ? ajustarOferta(base, "credito", valorPedido) : base;
  // a simulação é a prévia; com o extrato o motor refaz a oferta e ela vale (pedido menor que o confirmado fica como pedido)
  const conf = status?.confirmacao;
  const confirmada = conf?.estado === "CONFIRMADA" && conf.oferta ? conf.oferta : undefined;
  const oferta: Oferta | undefined = confirmada
    ? (valorPedido && valorPedido < confirmada.valorLiberado ? ajustarOferta(confirmada, "credito", valorPedido) : confirmada)
    : previa;

  // benefícios do pedido: cada um pede o seu extrato e a sua conta
  const bensPedido = [...new Set((selecao?.linhas ?? []).map((l) => l.beneficio))].map((chave) => {
    const b = sim?.analise?.beneficios.find((x) => x.chave === chave);
    return { chave, especie: b?.especie ?? "", nbFinal: b?.nbFinal ?? null,
      rotulo: b ? `Benefício ${b.especie.toLowerCase()}${b.nbFinal ? ` · final ${b.nbFinal}` : ""}` : "Benefício" };
  });
  const meioDoExtrato = (chave: string) => {
    const nb = bensPedido.find((x) => x.chave === chave)?.nbFinal;
    return bensPedido.length > 1 && nb ? status?.extratosPorNb?.[nb]?.conta?.meio : undefined;
  };
  const contaDe = (chave: string): DadosBancarios => bancos[chave]
    ?? { ...banco, recebimento: meioDoExtrato(chave) ?? (bensPedido.length > 1 ? "" : banco.recebimento), banco: "", agencia: "", conta: "", contaDoCliente: false };

  if (!sim || (modoLinhas ? !selecao?.linhas.length : !oferta || !previa)) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10 text-center">
        <p className="mb-4">Faça uma simulação antes de emitir o pedido.</p>
        <LinkFluxo href="/parceiro/simular" className={estilosBotao("acao")}>Ir para Simular</LinkFluxo>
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
          <LinkFluxo href={`/parceiro/pedidos`} className={estilosBotao("acao")}>Acompanhar pedido</LinkFluxo>
          {sim.analise?.portabilidade && !modoLinhas && (
            <LinkFluxo href="/parceiro/pedido/analise" className={estilosBotao("secundario")}>
              Pedir também a portabilidade ({moeda(sim.analise.portabilidade.troco)} de troco)
            </LinkFluxo>
          )}
          <LinkFluxo href="/parceiro/simular" className={estilosBotao("secundario")}>Nova simulação</LinkFluxo>
        </div>
      </main>
    );
  }

  const c = (k: keyof DadosCliente) => (e: React.ChangeEvent<HTMLInputElement>) => setCliente({ ...cliente, [k]: e.target.value });

  const docs = status?.docs ?? {};
  const lido = (x?: SituacaoDocumento) => ["LIDO", "RECEBIDO"].includes(x?.estado ?? "");
  // extrato de cada benefício: o motor lê o NB do extrato e liga ao benefício
  const extratoDe = (nbFinal: string | null): SituacaoDocumento | undefined => {
    if (bensPedido.length <= 1 || !nbFinal) return docs.EXTRATO;
    const x = status?.extratosPorNb?.[nbFinal];
    return x ?? (docs.EXTRATO?.estado === "LENDO" ? docs.EXTRATO : undefined);
  };
  const extratoOk = modoLinhas
    ? bensPedido.every((b) => lido(extratoDe(b.nbFinal)))
    : lido(docs.EXTRATO) && (!conf || conf.estado === "CONFIRMADA" || conf.estado === "CONFERENCIA");
  // DIGITACAO-100 (16/12): conta de crédito completa sempre, recebendo em conta ou por cartão
  const contaOk = (k: DadosBancarios) => (k.recebimento === "CONTA" || k.recebimento === "CARTAO")
    && !!k.banco.trim() && soDigitos(k.agencia).length > 0 && soDigitos(k.conta).length >= 2 && !!k.tipoConta && k.contaDoCliente;
  const algumCartao = modoLinhas ? bensPedido.some((b) => contaDe(b.chave).recebimento === "CARTAO") : banco.recebimento === "CARTAO";
  const cartaoOk = !!docs.CARTAO_BENEFICIO && docs.CARTAO_BENEFICIO.estado !== "RECUSADO";
  const identidadeOk = [docs.RG, docs.CIN, docs.CNH].some((d) => d && d.estado !== "RECUSADO");
  const dadosOk = cliente.nome.trim().split(" ").length >= 2 && celularValido(celular) && !!cliente.nascimento && soDigitos(cliente.cep).length === 8 && !!cliente.endereco && !!cliente.numero && emailValido(cliente.email);
  const paiOk = !!cliente.paiNaoConsta || (cliente.nomePai ?? "").trim().split(" ").length >= 2;
  const digitacaoOk = !!cliente.sexo && !!cliente.estadoCivil && (cliente.nomeMae ?? "").trim().split(" ").length >= 2 && paiOk
    && !!cliente.naturalidadeCidade?.trim() && (cliente.naturalidadeUf ?? "").length === 2
    && !!cliente.rg?.trim() && !!cliente.orgaoEmissor?.trim() && (cliente.ufRg ?? "").length === 2 && !!cliente.dataExpedicao;
  const contasOk = (modoLinhas ? bensPedido.every((b) => contaOk(contaDe(b.chave))) : contaOk(banco)) && (!algumCartao || cartaoOk);
  const passoOk = [extratoOk, identidadeOk, dadosOk && digitacaoOk && contasOk][passo];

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

  // forma de recebimento e conta só pelo extrato lido (nunca birô nem consulta)
  type FonteConta = { meio: "CONTA" | "CARTAO"; banco?: string | null; agencia?: string | null; conta?: string | null } | null | undefined;
  const fonteUnica: FonteConta = cadMotor && (cadMotor.recebeCartao || cadMotor.contaBeneficio)
    ? { meio: cadMotor.recebeCartao ? "CARTAO" : "CONTA", ...(cadMotor.contaBeneficio ?? {}) } : null;
  const formConta = (k: DadosBancarios, setK: (d: DadosBancarios) => void, id: string, fonte: FonteConta) => (
    <>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-titulo">Como o cliente recebe o benefício?</legend>
            <div className="grid grid-cols-2 gap-3">
              {([["CONTA", "Em conta"], ["CARTAO", "Cartão magnético"]] as const).map(([v, t]) => (
                <button key={v} type="button" onClick={() => setK({ ...k, recebimento: v })}
                  className={cn("h-12 rounded-xl border text-sm font-semibold", k.recebimento === v ? "border-marca bg-gelo text-marca" : "border-borda bg-white")}>
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="text-sm">
            {fonte ? <>Pelo extrato, o benefício é pago {fonte.meio === "CARTAO" ? "por cartão magnético" : "em conta"}. Já deixamos marcado.</>
              : "Marque como o cliente recebe. O extrato do benefício confirma."}
          </p>
          {k.recebimento === "CONTA" && (
            <div className="space-y-1 rounded-xl bg-bloco p-3 text-sm">
              <p>O crédito vai na conta onde o cliente recebe o benefício. Preencha os dados completos dessa conta, conferindo com o extrato.</p>
              {fonte?.meio === "CONTA" && (fonte.banco || fonte.conta) && (
                <p className="font-semibold text-titulo">
                  Pelo extrato: banco {fonte.banco ?? "-"}
                  {fonte.agencia ? ` · agência ${fonte.agencia}` : ""}
                  {fonte.conta ? ` · conta ${fonte.conta}` : ""}
                </p>
              )}
            </div>
          )}
          {k.recebimento === "CARTAO" && (
          <p className="text-sm">Recebendo por cartão, o crédito precisa de uma conta no nome e no CPF do titular do benefício. Informe a conta completa.</p>
          )}
          {!!k.recebimento && (<>
          <div className="space-y-1.5">
            <label htmlFor={`banco-${id}`} className="block text-sm font-medium text-titulo">Banco</label>
            <input id={`banco-${id}`} list="lista-bancos" autoComplete="off" placeholder="Digite o código ou o nome" value={k.banco}
              onChange={(e) => setK({ ...k, banco: e.target.value })}
              className="h-12 w-full rounded-xl border border-borda bg-white px-3 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Agência" name={`agencia-${id}`} inputMode="numeric" value={k.agencia} onChange={(e) => setK({ ...k, agencia: e.target.value })} />
            <Campo rotulo="Conta com dígito" name={`conta-${id}`} placeholder="12345-6" value={k.conta} onChange={(e) => setK({ ...k, conta: e.target.value })} />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-titulo">Tipo de conta</legend>
            <div className="grid grid-cols-2 gap-3">
              {(["CORRENTE", "POUPANCA"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setK({ ...k, tipoConta: t })}
                  className={cn("h-12 rounded-xl border text-sm font-semibold", k.tipoConta === t ? "border-marca bg-gelo text-marca" : "border-borda bg-white")}>
                  {t === "CORRENTE" ? "Corrente" : "Poupança"}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex gap-3 rounded-xl bg-bloco p-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5 accent-marca" checked={k.contaDoCliente}
              onChange={(e) => setK({ ...k, contaDoCliente: e.target.checked })} />
            A conta está no nome e no CPF do cliente.
          </label>
          </>)}
    </>
  );

  async function enviar() {
    setEnviando(true);
    setFalha("");
    let r;
    try {
      const bancosLinhas = modoLinhas ? Object.fromEntries(bensPedido.map((b) => [b.chave, contaDe(b.chave)])) : undefined;
      r = await api.emitirPedido({
      simulacaoId: sim!.id,
      celular: soDigitos(celular),
      prazo: modoLinhas ? Math.max(0, ...selecao!.linhas.map((l) => l.prazo ?? 0)) : oferta!.prazo,
      valor: modoLinhas ? undefined : confirmada ? oferta!.valorLiberado : valorPedido,
      cliente,
      banco: modoLinhas ? bancosLinhas![bensPedido[0].chave] : banco,
      linhas: modoLinhas ? selecao!.linhas : undefined,
      bancos: bancosLinhas,
      documentos: [...(extratoOk ? ["EXTRATO_INSS" as const] : []), ...(identidadeOk ? ["DOCUMENTO_PESSOAL" as const] : [])],
      observacao: obs || undefined,
      reversao: reversao ? { contrato: reversao.contrato, motivo: reversao.motivo, nota: reversao.nota } : undefined,
      });
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível emitir o pedido agora.");
      setEnviando(false);
      return;
    }
    if (!sim?.analise?.portabilidade || modoLinhas) sessionStorage.removeItem("portal:simulacao");
    sessionStorage.removeItem("portal:linhas");   // com portabilidade, o parceiro ainda pode pedir
    if (reversao) localStorage.removeItem("mesa:reversao");
    setResultado(r);
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 py-4 md:max-w-2xl md:px-8 md:py-6">
      {reversao && (
        <Card className="space-y-1 border-alerta-texto/40 bg-destaque-suave py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-alerta-texto">Pedido de reversão</p>
          <p className="text-sm">Contrato <b>{reversao.contrato}</b> · {reversao.rotulo}. Sai com o mesmo assessor e estabelecimento do contrato original.</p>
          <p className="text-sm text-texto/80">Anotação: {reversao.nota}</p>
        </Card>
      )}
      {modoLinhas && selecao ? (
      <Card className="space-y-2 bg-gelo py-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-texto/70">Linhas do pedido</p>
          <LinkFluxo href="/parceiro/simular" className="text-sm font-semibold text-marca hover:underline">Trocar seleção</LinkFluxo>
        </div>
        <ul className="divide-y divide-borda text-sm">
          {selecao.resumo.map((r) => (
            <li key={`${r.tipo}-${r.beneficio}`} className="flex justify-between gap-3 py-1.5">
              <span><span className="font-semibold text-titulo">{r.rotulo}</span> · {r.detalhe}</span>
              <span className="font-semibold tabular-nums text-titulo">{moeda(r.valor)}</span>
            </li>
          ))}
        </ul>
        <p className="flex justify-between border-t border-borda pt-1.5 text-sm font-bold text-titulo">
          <span>Total hoje</span><span>{moeda(selecao.resumo.filter((r) => r.tipo !== "AUMENTO" || selecao.resumo.length === 1).reduce((t, r) => t + r.valor, 0))}</span>
        </p>
      </Card>
      ) : oferta && (
      <Card className="flex items-center justify-between bg-gelo py-3">
        <div className="text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-texto/70">{confirmada ? "Confirmada pelo extrato" : "Prévia da simulação"}</p>
          <p className="font-bold text-titulo">{moeda(oferta.valorLiberado)}</p>
          <p>{oferta.prazo}x de {moeda(oferta.parcela)}{oferta.banco ? ` · ${oferta.banco}` : ""}</p>
        </div>
        {!confirmada && <LinkFluxo href="/parceiro/simular" className="text-sm font-semibold text-marca hover:underline">Trocar prazo</LinkFluxo>}
      </Card>
      )}

      <ol className="flex gap-2" aria-label="Etapas">
        {PASSOS.map((p, i) => (
          <li key={p} className="flex-1">
            <div className={cn("h-1.5 rounded-full", i <= passo ? "bg-marca" : "bg-borda")} />
            <p className={cn("mt-1.5 text-xs", i === passo ? "font-semibold text-titulo" : "text-texto/70")}>{i + 1}. {p}</p>
          </li>
        ))}
      </ol>

      {passo === 0 && alvo && modoLinhas && (
        <div className="space-y-3">
          {bensPedido.map((bp) => (
            <EnvioDocumento key={bp.chave} alvo={alvo} tipo="EXTRATO" titulo={bensPedido.length > 1 ? `Extrato do INSS · ${bp.rotulo}` : "Extrato do INSS"}
              rotuloBotao="Enviar extrato" situacao={extratoDe(bp.nbFinal)} onEnviado={recarregar}
              ajuda={<>Histórico de Empréstimo Consignado <strong>deste benefício</strong>{bp.nbFinal ? <> (NB final <strong>{bp.nbFinal}</strong>)</> : null}, emitido <strong>hoje</strong> no Meu INSS (PDF).</>} />
          ))}
          <ComoFazer tema="extrato" />
          {bensPedido.length > 1 && <p className="text-xs text-texto/80">O motor lê o número do benefício em cada extrato e liga ao benefício certo.</p>}
          {docs.EXTRATO?.estado === "LIDO" && cadMotor?.nome && (
            <p className="rounded-xl bg-bloco p-3 text-sm">Pelo cadastro, este CPF é de <strong>{titulo(cadMotor.nome)}</strong>. Confira se é o seu cliente antes de continuar.</p>
          )}
          <p className="rounded-xl bg-bloco p-3 text-sm">Com os extratos, a mesa confere cada linha (valor do novo, saldo e troco de cada contrato) antes de mandar ao banco.</p>
        </div>
      )}

      {passo === 0 && alvo && !modoLinhas && oferta && previa && (
        <div className="space-y-3">
          <EnvioDocumento alvo={alvo} tipo="EXTRATO" titulo="Extrato do INSS" rotuloBotao="Enviar extrato" situacao={docs.EXTRATO} onEnviado={recarregar}
            ajuda={<>Envie o <strong>Histórico de Empréstimo Consignado</strong> emitido <strong>hoje</strong> no Meu INSS (PDF).
              A leitura do extrato preenche o cadastro e a conta do benefício. Extrato de pagamento ou de outro dia é recusado.</>} />
          <ComoFazer tema="extrato" />
          {docs.EXTRATO?.estado === "LIDO" && cadMotor?.nome && (
            <p className="rounded-xl bg-bloco p-3 text-sm">Pelo cadastro, este CPF é de <strong>{titulo(cadMotor.nome)}</strong>. Confira se é o seu cliente antes de continuar.</p>
          )}
          {conf && conf.estado !== "SEM_EXTRATO" && docs.EXTRATO?.estado !== "LENDO" && (
            <ConfirmacaoDaOferta conf={conf} previa={previa} oferta={oferta} />
          )}
        </div>
      )}

      {passo === 1 && alvo && (
        <div className="space-y-3">
          <EnvioDocumento alvo={alvo} tipo={docs.RG ? "RG" : docs.CIN ? "CIN" : docs.CNH ? "CNH" : "RG"} escolherIdentidade rotuloBotao="Enviar documento" titulo="Documento com foto"
            situacao={docs.RG ?? docs.CIN ?? docs.CNH} onEnviado={recarregar} extra={{ celular: soDigitos(celular), nome: cliente.nome }}
            ajuda="RG, CIN ou CNH do cliente, frente e verso. Obrigatório: a leitura confere com o cadastro e preenche a próxima etapa." />
          {!identidadeOk && <p className="text-xs text-texto/80">Envie o documento com foto para continuar.</p>}
        </div>
      )}

      {passo === 2 && (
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
          <Campo rotulo="E-mail do cliente" name="email" type="email" value={cliente.email ?? ""} onChange={c("email")}
            ajuda={cliente.email && !emailValido(cliente.email) ? "Confira o e-mail." : "Obrigatório: os bancos pedem na digitação."} />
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
          <CardTitle>Para a digitação</CardTitle>
          <p className="text-sm">{Object.keys(cadMotor?.jaTemos ?? {}).length ? "Já preenchemos o que a leitura dos documentos trouxe. Confira e complete." : "Complete com o documento do cliente em mãos."}</p>
          <div className="grid grid-cols-2 gap-3">
            <Selecao rotulo="Sexo" valor={cliente.sexo} onMudar={(v) => setCliente({ ...cliente, sexo: v })} opcoes={[["F", "Feminino"], ["M", "Masculino"]]} />
            <Selecao rotulo="Estado civil" valor={cliente.estadoCivil} onMudar={(v) => setCliente({ ...cliente, estadoCivil: v })}
              opcoes={[["SOLTEIRO", "Solteiro(a)"], ["CASADO", "Casado(a)"], ["DIVORCIADO", "Divorciado(a)"], ["VIUVO", "Viúvo(a)"], ["UNIAO_ESTAVEL", "União estável"]]} />
          </div>
          <Campo rotulo="Nome da mãe" name="nomeMae" autoComplete="off" value={cliente.nomeMae ?? ""} onChange={c("nomeMae")} />
          <div className="space-y-2">
            <Campo rotulo="Nome do pai" name="nomePai" autoComplete="off" disabled={!!cliente.paiNaoConsta}
              value={cliente.paiNaoConsta ? "" : cliente.nomePai ?? ""} onChange={c("nomePai")} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-marca" checked={!!cliente.paiNaoConsta}
                onChange={(e) => setCliente({ ...cliente, paiNaoConsta: e.target.checked, ...(e.target.checked ? { nomePai: "" } : {}) })} />
              Não consta no documento
            </label>
          </div>
          <div className="grid grid-cols-[1fr_96px] gap-3">
            <Campo rotulo="Naturalidade (cidade)" name="natCidade" value={cliente.naturalidadeCidade ?? ""} onChange={c("naturalidadeCidade")} />
            <Campo rotulo="UF" name="natUf" maxLength={2} value={cliente.naturalidadeUf ?? ""} onChange={(e) => setCliente({ ...cliente, naturalidadeUf: e.target.value.toUpperCase() })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="RG (número)" name="rg" value={cliente.rg ?? ""} onChange={c("rg")} />
            <Campo rotulo="Órgão emissor" name="orgao" value={cliente.orgaoEmissor ?? ""} onChange={(e) => setCliente({ ...cliente, orgaoEmissor: e.target.value.toUpperCase() })} />
            <Campo rotulo="UF do RG" name="ufRg" maxLength={2} value={cliente.ufRg ?? ""} onChange={(e) => setCliente({ ...cliente, ufRg: e.target.value.toUpperCase() })} />
            <Campo rotulo="Data de expedição" name="dataExpedicao" type="date" value={cliente.dataExpedicao ?? ""} onChange={c("dataExpedicao")} />
          </div>
        </Card>
      )}

      {passo === 2 && (
        <Card className="space-y-4">
          <CardTitle>Conta para o crédito</CardTitle>
          {modoLinhas ? bensPedido.map((bp) => (
            <div key={bp.chave} className="space-y-3 rounded-xl border border-borda p-3">
              <p className="text-sm font-bold uppercase tracking-wide text-titulo">{bp.rotulo}</p>
              {formConta(contaDe(bp.chave), (d) => setBancos((x) => ({ ...x, [bp.chave]: d })), bp.chave, bensPedido.length === 1 ? fonteUnica : (bp.nbFinal ? status?.extratosPorNb?.[bp.nbFinal]?.conta : null))}
            </div>
          )) : formConta(banco, setBanco, "unico", fonteUnica)}
          {algumCartao && (<>
          {alvo && (
            <EnvioDocumento alvo={alvo} tipo="CARTAO_BENEFICIO" titulo="Foto do cartão do benefício" rotuloBotao="Enviar foto do cartão" situacao={docs.CARTAO_BENEFICIO}
              onEnviado={recarregar} extra={{ celular: soDigitos(celular), nome: cliente.nome }}
              ajuda="Obrigatória quando o benefício é pago por cartão magnético. Foto da frente do cartão, com o nome legível." />
          )}
          </>)}
        </Card>
      )}

      {passo === 2 && (
        <Card className="space-y-1.5">
          <label htmlFor="obs" className="block text-sm font-medium text-titulo">Observação (opcional)</label>
          <textarea id="obs" rows={3} value={obs} onChange={(e) => setObs(e.target.value)}
            className="w-full rounded-xl border border-borda p-3 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20" />
        </Card>
      )}

      {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
      <div className="flex gap-3 pt-1">
        {passo > 0 && <Button variante="secundario" className="flex-1" onClick={() => setPasso(passo - 1)}>Voltar</Button>}
        {passo < 2 ? (
          <Button className="flex-[2]" disabled={!passoOk} onClick={() => setPasso(passo + 1)}>Continuar</Button>
        ) : (
          <Button className="flex-[2]" disabled={!passoOk} carregando={enviando} onClick={enviar}>Enviar pedido</Button>
        )}
      </div>
      {passo === 2 && !passoOk && (
        <p className="text-center text-xs text-texto/80">
          Falta completar: {[!emailValido(cliente.email) && "e-mail do cliente", !dadosOk && emailValido(cliente.email) && "dados do cliente",
            !paiOk && "nome do pai (ou marque que não consta)", !digitacaoOk && paiOk && "dados para a digitação",
            !contasOk && "conta para o crédito (banco, agência, conta com dígito e tipo)"].filter(Boolean).join(", ")}.
        </p>
      )}
      <datalist id="lista-bancos">{BANCOS.map((x) => <option key={x} value={x} />)}</datalist>
    </main>
  );
}

function Selecao({ rotulo, valor, onMudar, opcoes }: { rotulo: string; valor?: string; onMudar: (v: string) => void; opcoes: [string, string][] }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-titulo">{rotulo}</label>
      <select value={valor ?? ""} onChange={(e) => onMudar(e.target.value)}
        className="h-12 w-full rounded-xl border border-borda bg-white px-3 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20">
        <option value="">Selecione</option>
        {opcoes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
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
        <LinkFluxo href="/parceiro/pedido/analise" className={cn(estilosBotao("secundario"), "w-full")}>Pedir análise de portabilidade e refin</LinkFluxo>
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
