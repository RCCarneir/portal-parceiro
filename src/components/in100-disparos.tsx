"use client";
// 24/12 (pedido da rotina diária): "IN100 liberando" no topo de Vendas e Gestão de vendas, e "Disparo não chegou"
// (o lembrete do WhatsApp não chegou ao cliente: o time liga). Dados do motor v40 (/mesa/vendas/in100 e /mesa/vendas/disparos).
import { useCallback, useEffect, useMemo, useState } from "react";
import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiVendas, type DisparoItem, type Disparos, type In100, type OpcaoFone } from "@/lib/vendas";
import { moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";

const foneBr = (n: string) => (n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}` : n.length === 10 ? `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}` : n);
const FONTE: Record<string, string> = { CONVERSA: "conversa", CADASTRO: "cadastro", LEGADO_CELULAR: "legado", LEGADO_TELEFONE: "legado", LEGADO_FONERECADOS: "recados", LEGADO_FONECOMERCIAL: "comercial" };
const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Todas as opções de telefone do cliente; o que a Meta recusou aparece riscado. */
export function Telefones({ lista }: { lista: OpcaoFone[] }) {
  if (!lista.length) return <span className="text-[11px] text-texto/60">sem telefone no cadastro</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {lista.map((f) => (
        <a key={f.numero} href={`tel:+55${f.numero}`} title={f.recusado ? "A Meta disse que este número não tem WhatsApp" : `${f.tipo.toLowerCase()} · ${FONTE[f.fonte] ?? f.fonte}`}
          className={cn("whitespace-nowrap rounded-full px-1.5 py-0.5 text-[11px] font-semibold", f.recusado ? "bg-erro-suave text-erro line-through" : f.tipo === "CELULAR" ? "bg-gelo text-marca" : "bg-bloco text-titulo")}>
          {foneBr(f.numero)}<span className="ml-1 font-normal no-underline">{f.recusado ? "sem WhatsApp" : f.tipo === "FIXO" ? "fixo" : FONTE[f.fonte] ?? ""}</span>
        </a>))}
    </span>
  );
}

const quando = (dias: number | null, libera: string | null) =>
  dias === 0 ? "Hoje" : dias === 1 ? "Amanhã" : libera ? libera.split("-").reverse().slice(0, 2).join("/") : "-";

/** Bloco do topo: quem libera hoje, amanhã e nos próximos 7 dias, com valor, estado do contato e telefones. */
export function BlocoIn100() {
  const [d, setD] = useState<In100>();
  const [falha, setFalha] = useState(false);
  useEffect(() => {
    const ler = () => apiVendas.in100().then((r) => { setD(r); setFalha(false); }).catch(() => setFalha(true));
    ler(); const t = setInterval(ler, 120_000); return () => clearInterval(t);
  }, []);
  if (falha && !d) return null;
  if (!d || d.total === 0) return null;
  const hoje = d.itens.filter((i) => i.dias === 0).length, amanha = d.itens.filter((i) => i.dias === 1).length;
  return (
    <details open={!!d.ligar} className="border-b border-borda bg-sucesso-suave/40 px-4 py-2">
      <summary className="cursor-pointer text-sm font-bold text-titulo">
        IN100 liberando · hoje {hoje} · amanhã {amanha} · 7 dias {d.total}{d.valor ? ` · ${moeda(d.valor)} ofertados` : ""}
        {!!d.ligar && <span className="ml-2 rounded-full bg-erro px-2 py-0.5 text-xs text-white">Ligar · {d.ligar}</span>}
      </summary>
      <ul className="mt-1.5 max-h-72 divide-y divide-borda overflow-y-auto rounded-xl border border-borda bg-white">
        {d.itens.map((i) => (
          <li key={i.cpf + (i.libera ?? "")} className={cn("grid grid-cols-[70px_minmax(0,1.2fr)_110px_minmax(0,1.3fr)_minmax(0,2fr)] items-center gap-2 px-3 py-1.5 text-sm", i.ligar && "bg-erro-suave/50")}>
            <b className={cn("text-xs", i.dias !== null && i.dias <= 1 ? "text-erro" : "text-titulo")}>{quando(i.dias, i.libera)}</b>
            <span className="min-w-0"><a href={`/equipe/mesa/?cpf=${i.cpf}`} className="block truncate font-semibold text-titulo hover:underline">{i.nome || "Sem nome"}</a>
              <span className="text-[11px] text-texto/70">{i.ticket ? `#${i.ticket}` : "sem atendimento"}</span></span>
            <b className="text-titulo">{i.valor ? moeda(i.valor) : "-"}</b>
            <span className="min-w-0 text-xs">
              {i.ligar && <span className="mr-1 inline-flex items-center gap-0.5 rounded-full bg-erro px-1.5 py-0.5 font-bold text-white"><PhoneCall className="h-3 w-3" />Ligar</span>}
              <span className={cn(i.contato.startsWith("Disparo") ? "font-semibold text-erro" : i.contato === "Cliente respondeu" ? "font-semibold text-sucesso-texto" : "text-texto/80")}>{i.contato}</span>
            </span>
            <Telefones lista={i.telefones} />
          </li>))}
      </ul>
    </details>
  );
}

export function useDisparos() {
  const [d, setD] = useState<Disparos>();
  const ler = useCallback(() => apiVendas.disparos().then(setD).catch(() => undefined), []);
  useEffect(() => { ler(); const t = setInterval(ler, 120_000); return () => clearInterval(t); }, [ler]);
  return { d, ler, setD };
}

/** Lista "Disparo não chegou". Vendas: só quem é para ligar e ninguém registrou o contato. Gestão: tudo, com a conta por frente e motivo. */
export function ListaDisparos({ d, gestao, registrado }: { d?: Disparos; gestao?: boolean; registrado: () => void }) {
  const [gravando, setGravando] = useState("");
  const [erro, setErro] = useState("");
  const abertos = useMemo(() => (d?.itens ?? []).filter((i) => i.acao === "LIGAR" && !i.contatoPor), [d]);
  const lista = gestao ? (d?.itens ?? []) : abertos;
  const resumo = useMemo(() => {
    const m = new Map<string, { frente: string; motivo: string; acao: string; n: number; assumidos: number; valor: number }>();
    for (const i of d?.itens ?? []) {
      const k = `${i.acao}|${i.frenteRotulo}|${i.motivoRotulo}`;
      const x = m.get(k) ?? { frente: i.frenteRotulo, motivo: i.motivoRotulo, acao: i.acao, n: 0, assumidos: 0, valor: 0 };
      x.n += 1; if (i.contatoPor) x.assumidos += 1; else if (i.acao === "LIGAR") x.valor += i.valor ?? 0;
      m.set(k, x);
    }
    return [...m.values()];
  }, [d]);
  async function registrar(i: DisparoItem) {
    setGravando(i.cpf + i.frente); setErro("");
    try { await apiVendas.contatoDisparo({ cpf: i.cpf, frente: i.frente }); registrado(); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível agora."); }
    setGravando("");
  }
  const ACAO: Record<string, string> = { LIGAR: "Ligar", NAO_CONTATAR: "Não contatar", INTERNO: "Interno" };
  return (
    <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-borda bg-white">
      <p className="border-b border-borda px-3 py-2 text-sm font-semibold text-titulo">
        Disparo não chegou · últimos {d?.dias ?? 7} dias · {abertos.length} para ligar{d?.valorParado ? ` · ${moeda(d.valorParado)} parados` : ""}
        {gestao && d ? ` · ${d.assumidos ?? 0} já com contato registrado · ${d.jaEscreveram ?? 0} escreveram depois (saíram)` : " · quem escrever ou tiver o contato registrado sai da lista"}
      </p>
      {gestao && resumo.length > 0 && (
        <table className="w-full border-b border-borda text-xs">
          <thead className="bg-bloco text-left text-texto/80"><tr><th className="px-3 py-1">Ação</th><th>Frente</th><th>Motivo</th><th className="text-right">Clientes</th><th className="text-right">Assumidos</th><th className="px-3 text-right">Valor parado</th></tr></thead>
          <tbody>{resumo.map((x) => (
            <tr key={x.acao + x.frente + x.motivo} className="border-t border-borda">
              <td className="px-3 py-1 font-semibold">{ACAO[x.acao] ?? x.acao}</td><td>{x.frente}</td><td>{x.motivo}</td>
              <td className="text-right">{x.n}</td><td className="text-right">{x.assumidos}</td><td className="px-3 text-right">{x.valor ? moeda(x.valor) : "-"}</td>
            </tr>))}</tbody>
        </table>)}
      {erro && <p className="px-3 pt-2 text-sm text-erro">{erro}</p>}
      <ul className="max-h-[calc(100dvh-260px)] divide-y divide-borda overflow-y-auto">
        {!d && <li className="px-3 py-2 text-sm">Carregando…</li>}
        {d && lista.length === 0 && <li className="px-3 py-2 text-sm text-texto/70">Ninguém para ligar agora.</li>}
        {lista.map((i) => (
          <li key={i.cpf + i.frente + (i.quando ?? "")} className={cn("grid grid-cols-[100px_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,2fr)_auto] items-center gap-2 px-3 py-2 text-sm", i.acao !== "LIGAR" && "opacity-60")}>
            <span className="text-xs text-texto/70">{i.quando ? hora(i.quando) : "-"}<br />{i.frenteRotulo}</span>
            <span className="min-w-0">{i.cpf ? <a href={`/equipe/mesa/?cpf=${i.cpf}`} className="block truncate font-semibold text-titulo hover:underline">{i.nome || "Sem nome"}</a> : <b className="block truncate">Sem CPF</b>}
              <span className="text-[11px] text-texto/70">{i.ticket ? `#${i.ticket}` : "sem atendimento"}{i.valor ? ` · ${moeda(i.valor)}` : ""}</span></span>
            <span className="min-w-0 text-xs"><b className={i.acao === "LIGAR" ? "text-erro" : "text-titulo"}>{ACAO[i.acao]}</b> · {i.motivoRotulo}</span>
            {i.contatoPor ? <span className="text-xs text-sucesso-texto">Contato registrado por {i.contatoPor}{i.contatoEm ? ` em ${hora(i.contatoEm)}` : ""}</span> : <Telefones lista={i.telefones} />}
            {i.acao === "LIGAR" && !i.contatoPor && i.cpf
              ? <Button variante="secundario" className="h-8 text-xs" carregando={gravando === i.cpf + i.frente} onClick={() => registrar(i)}>Registrei o contato</Button>
              : <span />}
          </li>))}
      </ul>
    </div>
  );
}
