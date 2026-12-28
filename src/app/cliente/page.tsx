"use client";
import { Suspense, useEffect, useState } from "react";
import { ComoFazer } from "@/components/como-fazer";
import { useSearchParams } from "next/navigation";
import { Calculator, Check, Clock, FileSignature, LogOut, MessageCircle, Share, ShieldCheck, Smartphone } from "lucide-react";
import Link from "next/link";
import { Marca } from "@/components/marca";
import { Card } from "@/components/ui/card";
import { Button, estilosBotao } from "@/components/ui/button";
import { Campo } from "@/components/ui/input";
import { MODO_REAL } from "@/lib/api";
import { apiCliente, type Contrato } from "@/lib/api-cliente";
import { dataCurta, moeda, soDigitos } from "@/lib/formato";
import { ESTEIRA } from "@/lib/status";
import type { StatusPedido } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const SUPORTE = process.env.NEXT_PUBLIC_WHATSAPP_SUPORTE ?? "";

/** Os mesmos status do parceiro, escritos para o cliente. */
const PARA_CLIENTE: Record<StatusPedido, { rotulo: string; faca?: string; selo: string }> = {
  AGUARDANDO_DOCUMENTOS: { rotulo: "Aguardando documentos", selo: "bg-destaque-suave text-alerta-texto",
    faca: "Envie seu documento com foto e o extrato do INSS para quem está te atendendo." },
  RECEBIDO: { rotulo: "Pedido recebido", selo: "bg-gelo text-marca" },
  EM_VALIDACAO: { rotulo: "Em análise", selo: "bg-gelo text-marca",
    faca: "Nossa equipe está conferindo seus dados. Se faltar algo, avisamos." },
  PROPOSTA_ENVIADA: { rotulo: "Enviado ao banco", selo: "bg-gelo text-marca" },
  AGUARDANDO_ASSINATURA: { rotulo: "Falta sua assinatura", selo: "bg-destaque-suave text-alerta-texto",
    faca: "Toque em Assinar contrato e siga os passos no celular." },
  ANUENCIA: { rotulo: "Falta seu aceite no Meu INSS", selo: "bg-destaque-suave text-alerta-texto",
    faca: "Abra o aplicativo Meu INSS e autorize o contrato. O dinheiro é liberado depois disso." },
  PAGA: { rotulo: "Dinheiro liberado", selo: "bg-sucesso-suave text-sucesso-texto" },
  NAO_APROVADO: { rotulo: "Não aprovado", selo: "bg-erro-suave text-erro" },
};

function mascaraData(s: string) {
  const d = soDigitos(s).slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
}

function paraIso(s: string) {
  const d = soDigitos(s);
  return d.length === 8 ? `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}` : "";
}

/** Cartão "Guardar no celular": botão no Android, instrução no iPhone, some quando já está instalado. */
function GuardarNoCelular() {
  const [evento, setEvento] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const [ios, setIos] = useState(false);
  const [instalado, setInstalado] = useState(true);
  useEffect(() => {
    setInstalado(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const h = (e: Event) => { e.preventDefault(); setEvento(e as Event & { prompt: () => Promise<void> }); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (instalado || (!evento && !ios)) return null;
  return (
    <Card className="flex gap-3 bg-gelo">
      <Smartphone className="mt-0.5 h-6 w-6 shrink-0 text-marca" />
      <div className="space-y-2 text-sm">
        <p className="font-bold text-titulo">Guarde no seu celular</p>
        {evento ? (
          <>
            <p>Assim você acompanha o contrato com um toque, sem procurar a mensagem.</p>
            <Button className="h-10 px-4 text-sm" onClick={() => evento.prompt().then(() => setEvento(null))}>Adicionar à tela inicial</Button>
          </>
        ) : (
          <p>
            Toque em <Share className="inline h-4 w-4 align-text-bottom" aria-label="Compartilhar" /> lá embaixo e depois em
            <strong> Adicionar à Tela de Início</strong>.
          </p>
        )}
      </div>
    </Card>
  );
}

function CartaoContrato({ c }: { c: Contrato }) {
  const s = PARA_CLIENTE[c.status];
  const passo = c.passo ?? ESTEIRA.indexOf(c.status);
  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium">Consignado {c.produto} · desde {dataCurta(c.criadoEm)}</p>
          <p className="text-2xl font-bold text-titulo">{c.valor != null ? moeda(c.valor) : "—"}</p>
          {c.parcela != null && c.prazo != null && <p className="text-sm">{c.prazo}x de {moeda(c.parcela)}</p>}
        </div>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", c.rotulo ? "bg-gelo text-marca" : s.selo)}>{c.rotulo ?? s.rotulo}</span>
      </div>
      {passo >= 0 && (
        <div aria-label={`Etapa ${passo + 1} de ${ESTEIRA.length}`} className="flex gap-1">
          {ESTEIRA.map((e, i) => (
            <span key={e} className={cn("h-1.5 flex-1 rounded-full", i <= passo ? "bg-marca" : "bg-borda")} />
          ))}
        </div>
      )}
      {c.detalhe && <p className="flex items-start gap-1.5 text-sm"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-marca" /> {c.detalhe}</p>}
      {s.faca && !c.rotulo && (c.linkAssinatura || c.status !== "AGUARDANDO_ASSINATURA") && <p className="rounded-lg bg-bloco px-3 py-2 text-sm">{s.faca}</p>}
      {c.status === "AGUARDANDO_DOCUMENTOS" && <ComoFazer tema="extrato" />}
      {c.status === "ANUENCIA" && <ComoFazer tema="anuencia" aberto />}
      {(c.linkAssinatura || c.status === "ANUENCIA" || c.status === "AGUARDANDO_ASSINATURA") && <ComoFazer tema="desbloqueio" />}
      {c.linkAssinatura && c.status !== "ANUENCIA" && <ComoFazer tema="anuencia" />}
      {c.linkAssinatura && (
        <a href={c.linkAssinatura} target="_blank" rel="noopener noreferrer" className={estilosBotao("acao", "w-full")}>
          <FileSignature className="h-5 w-5" /> Assinar contrato
        </a>
      )}
      {c.status === "PAGA" && (
        <p className="flex items-center gap-1.5 text-sm text-sucesso-texto"><Check className="h-4 w-4" /> Liberado em {dataCurta(c.atualizadoEm)}</p>
      )}
      {c.parceiro && <p className="text-xs text-texto/80">Atendimento: {c.parceiro}</p>}
    </Card>
  );
}

function AreaCliente() {
  const t = useSearchParams().get("t") ?? "";
  const [fase, setFase] = useState<"carregando" | "data" | "sem-link" | "pronto">("carregando");
  const [nome, setNome] = useState("");
  const [nasc, setNasc] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [lista, setLista] = useState<Contrato[]>();
  const [auto, setAuto] = useState(false);

  // ícone na tela inicial: o manifest leva o link do próprio cliente
  useEffect(() => {
    const l = document.createElement("link");
    l.rel = "manifest";
    l.href = MODO_REAL && t ? `/api/cliente/manifest.webmanifest?t=${encodeURIComponent(t)}` : "/cliente.webmanifest";
    document.head.appendChild(l);
    return () => { l.remove(); };
  }, [t]);

  useEffect(() => {
    apiCliente.eu(t)
      .then((r) => { setNome(r.nome); setFase("pronto"); })
      .catch(() => setFase(t ? "data" : "sem-link"));
  }, [t]);

  useEffect(() => {
    if (fase === "pronto") apiCliente.contratos().then(setLista).catch(() => setLista([]));
    if (fase === "pronto") apiCliente.autoatendimento().then((r) => setAuto(r.disponivel)).catch(() => setAuto(false));
  }, [fase]);

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    const iso = paraIso(nasc);
    if (!iso) { setErro("Digite a data completa, como 05/03/1958."); return; }
    setErro(""); setEnviando(true);
    try {
      const r = await apiCliente.entrar(t, iso);
      setNome(r.nome); setFase("pronto");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível abrir agora.");
    } finally {
      setEnviando(false);
    }
  }

  const suporte = SUPORTE && (
    <a href={`https://wa.me/${soDigitos(SUPORTE)}`} target="_blank" rel="noopener noreferrer" className={estilosBotao("secundario", "w-full")}>
      <MessageCircle className="h-5 w-5" /> Falar com a Carrera Carneiro
    </a>
  );

  const sair = (
    <button
      type="button"
      onClick={() => apiCliente.sair().finally(() => setFase(t ? "data" : "sem-link"))}
      className="mx-auto flex items-center gap-1.5 text-sm font-medium text-marca"
    >
      <LogOut className="h-4 w-4" /> Sair deste aparelho
    </button>
  );

  // Desktop (21/12): faixa e conteúdo na largura do cabeçalho; contratos à esquerda, atalhos à direita
  return (
    <main className="min-h-dvh">
      <div className="gradiente-tecnologico px-6 pb-10 pt-10 md:pb-16 md:pt-12">
        <div className="mx-auto max-w-sm md:max-w-5xl">
          <Marca claro area="Meu contrato" />
          <p className="mt-5 text-2xl font-bold leading-snug text-white md:mt-8 md:text-4xl">
            {fase === "pronto" ? `Olá${nome ? `, ${nome}` : ""}!` : "Acompanhe o seu contrato"}
          </p>
          <p className="mt-1 text-white/90 md:mt-2 md:text-lg">
            {fase === "pronto" ? "Aqui está o andamento do seu consignado." : <span className="hidden md:inline">Veja cada etapa, assine e tire dúvidas sem precisar ligar.</span>}
          </p>
        </div>
      </div>
      <div className="mx-auto -mt-5 max-w-sm space-y-4 px-4 pb-10 md:-mt-8 md:max-w-[1072px] md:px-6">
        {fase === "carregando" && <Card><p className="text-center text-sm">Carregando…</p></Card>}

        {fase === "sem-link" && (
          <Card className="space-y-3 md:max-w-xl md:p-8">
            <p className="font-bold text-titulo md:text-lg">Abra pelo link que você recebeu</p>
            <p className="text-sm">O acesso é pelo link pessoal enviado por quem te atendeu ou junto do contrato para assinar.</p>
            {suporte}
          </Card>
        )}

        {fase === "data" && (
          <form onSubmit={confirmar} noValidate>
            <Card className="p-0 md:grid md:grid-cols-2 md:overflow-hidden">
              <div className="hidden space-y-4 bg-gelo p-8 md:block">
                <ShieldCheck className="h-9 w-9 text-marca" />
                <p className="text-lg font-bold text-titulo">Seu acesso é protegido</p>
                <p className="text-sm">Pedimos a data de nascimento para confirmar que é você quem está abrindo o link. Depois disso você vê:</p>
                <ul className="space-y-2.5 text-sm">
                  <li className="flex gap-2"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-marca" /> Andamento do contrato, etapa por etapa</li>
                  <li className="flex gap-2"><FileSignature className="mt-0.5 h-4 w-4 shrink-0 text-marca" /> Assinatura e aceite no Meu INSS</li>
                  <li className="flex gap-2"><Calculator className="mt-0.5 h-4 w-4 shrink-0 text-marca" /> Simulação de um novo consignado</li>
                </ul>
              </div>
              <div className="space-y-4 p-5 md:flex md:flex-col md:justify-center md:p-8">
                <p className="hidden text-lg font-bold text-titulo md:block">Confirme que é você</p>
                <p className="text-sm">Para sua segurança, confirme a sua data de nascimento.</p>
                <Campo rotulo="Data de nascimento" name="nascimento" inputMode="numeric" autoComplete="bday" placeholder="DD/MM/AAAA"
                  value={nasc} onChange={(e) => setNasc(mascaraData(e.target.value))} erro={erro || undefined} />
                <Button type="submit" className="w-full" carregando={enviando}>Ver meu contrato</Button>
              </div>
            </Card>
          </form>
        )}

        {fase === "pronto" && (
          <div className="space-y-4 md:grid md:grid-cols-[minmax(0,1fr)_320px] md:items-start md:gap-6 md:space-y-0">
            <div className="space-y-4">
              {lista === undefined && <Card><p className="text-center text-sm">Carregando…</p></Card>}
              {lista?.length === 0 && (
                <Card><p className="text-sm">Ainda não há contrato em andamento no seu nome. Se você acabou de pedir, ele aparece aqui em instantes.</p></Card>
              )}
              {lista?.map((c) => <CartaoContrato key={c.id} c={c} />)}
            </div>
            <aside className="space-y-4 md:sticky md:top-6">
              <GuardarNoCelular />
              {auto && (
                <Card className="space-y-3">
                  <p className="font-bold text-titulo">Simule e peça o seu consignado</p>
                  <p className="text-sm">Veja as ofertas para o seu benefício e faça o pedido por aqui mesmo, com o extrato do INSS e um documento com foto.</p>
                  <Link href="/cliente/simular" className={estilosBotao("acao", "w-full")}><Calculator className="h-5 w-5" /> Simular agora</Link>
                </Card>
              )}
              {suporte}
              {sair}
            </aside>
          </div>
        )}
        <p className="pt-2 text-center text-xs text-texto/70">Carrera Carneiro · seus dados ficam protegidos.</p>
      </div>
    </main>
  );
}

export default function PaginaCliente() {
  return (
    <Suspense>
      <AreaCliente />
    </Suspense>
  );
}
