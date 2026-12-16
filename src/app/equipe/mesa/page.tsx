"use client";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Check, ChevronLeft, ChevronRight, ListTodo, MessageCircle, Phone, Plus, Search, ShieldAlert, Video, XCircle } from "lucide-react";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { apiMesa, salaVideo, SETORES, STATUS_CASO, TIPOS_TAREFA, type Ficha, type Setor, type StatusCaso, type Tarefa, type TipoTarefa } from "@/lib/mesa";
import { mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import { cn } from "@/lib/utils";

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();

function SeloTipo({ tipo }: { tipo: TipoTarefa }) {
  const t = TIPOS_TAREFA[tipo];
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", t.cor)}>{t.rotulo}</span>;
}

/** Meu dia: atrasadas, agora (próximas 2h) e mais tarde hoje. */
function MeuDia({ tarefas, aberta, abrir, concluir }: { tarefas: Tarefa[]; aberta?: string; abrir: (t: Tarefa) => void; concluir: (t: Tarefa) => void }) {
  const agora = new Date();
  const doDia = tarefas.filter((t) => !t.feita && new Date(t.quando) <= new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59));
  const grupos: [string, Tarefa[]][] = [
    ["Atrasadas", doDia.filter((t) => new Date(t.quando) < agora)],
    ["Hoje", doDia.filter((t) => new Date(t.quando) >= agora)],
  ];
  return (
    <div className="space-y-4">
      {grupos.map(([nome, lista]) => (
        <section key={nome} className="space-y-2">
          <p className={cn("text-xs font-bold uppercase tracking-wide", nome === "Atrasadas" ? "text-erro" : "text-titulo")}>{nome} · {lista.length}</p>
          {lista.length === 0 && <p className="text-sm text-texto/70">Nada aqui.</p>}
          {lista.sort((a, b) => a.quando.localeCompare(b.quando)).map((t) => (
            <div key={t.id} className={cn("rounded-xl border bg-white p-3", aberta === t.cliente.cpf ? "border-marca ring-2 ring-marca/20" : "border-borda")}>
              <button type="button" className="w-full text-left" onClick={() => abrir(t)}>
                <div className="flex items-center justify-between gap-2">
                  <SeloTipo tipo={t.tipo} />
                  <span className={cn("text-xs font-semibold", new Date(t.quando) < agora ? "text-erro" : "text-titulo")}>
                    {mesmoDia(new Date(t.quando), agora) ? hora(t.quando) : `${dia(t.quando)} ${hora(t.quando)}`}
                  </span>
                </div>
                <p className="mt-1 font-semibold text-titulo">{t.cliente.nome}</p>
                <p className="text-sm">{t.titulo}</p>
                <p className="mt-1 text-[11px] text-texto/70">{STATUS_CASO[t.statusCaso]} · {t.responsavel} · {t.origem === "MOTOR" ? "criada pelo motor" : t.origem === "PANORAMA" ? "Panorama" : "manual"}</p>
              </button>
              {t.origem === "PANORAMA" ? (
                <p className="mt-2 text-[11px] text-texto/70">Do Panorama: concluir lá durante a transição.</p>
              ) : (
                <button type="button" onClick={() => concluir(t)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-marca hover:underline">
                  <Check className="h-3.5 w-3.5" /> Feito
                </button>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

/** Agenda da semana: tarefas por dia (substitui a agenda do Panorama). */
function Agenda({ tarefas, abrir }: { tarefas: Tarefa[]; abrir: (t: Tarefa) => void }) {
  const [desloc, setDesloc] = useState(0);
  const base = new Date(); base.setDate(base.getDate() - base.getDay() + desloc * 7); base.setHours(0, 0, 0, 0);
  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(base); d.setDate(base.getDate() + i); return d; });
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <CardTitle>Agenda da semana</CardTitle>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Semana anterior" onClick={() => setDesloc(desloc - 1)} className="rounded-lg p-1.5 hover:bg-gelo"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => setDesloc(0)} className="rounded-lg px-2 py-1 text-sm font-semibold text-marca hover:bg-gelo">Hoje</button>
          <button type="button" aria-label="Próxima semana" onClick={() => setDesloc(desloc + 1)} className="rounded-lg p-1.5 hover:bg-gelo"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {dias.map((d) => {
          const doDia = tarefas.filter((t) => mesmoDia(new Date(t.quando), d)).sort((a, b) => a.quando.localeCompare(b.quando));
          const hojeD = mesmoDia(d, new Date());
          return (
            <div key={d.toISOString()} className={cn("min-h-40 rounded-lg border p-1.5", hojeD ? "border-marca bg-gelo/60" : "border-borda bg-white")}>
              <p className="mb-1 text-xs font-bold text-titulo">{d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" })}</p>
              <div className="space-y-1">
                {doDia.map((t) => (
                  <button key={t.id} type="button" onClick={() => abrir(t)}
                    className={cn("block w-full rounded-md px-1.5 py-1 text-left text-[11px] leading-tight", t.feita ? "bg-bloco text-texto/60 line-through" : TIPOS_TAREFA[t.tipo].cor)}>
                    <b>{hora(t.quando)}</b> {t.cliente.nome.split(" ")[0]} · {TIPOS_TAREFA[t.tipo].rotulo}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Marca3({ rotulo, valor, perigo, onMudar }: { rotulo: string; valor: boolean; perigo?: boolean; onMudar: (v: boolean) => void }) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm font-semibold",
      valor ? (perigo ? "border-erro bg-erro-suave text-erro" : "border-marca bg-gelo text-marca") : "border-borda bg-white text-titulo")}>
      <input type="checkbox" className="h-4 w-4 accent-marca" checked={valor} onChange={(e) => onMudar(e.target.checked)} />
      {rotulo}
    </label>
  );
}

/** Ficha do cliente: cadastro com marcas, benefícios, contratos, pedidos, linha do tempo e ações. */
function FichaCliente({ f, recarregar, aoAgendar }: { f: Ficha; recarregar: () => void; aoAgendar: () => void }) {
  const [marcas, setMarcas] = useState(f.marcas);
  const [nota, setNota] = useState("");
  const [novo, setNovo] = useState<{ quando: string; tipo: TipoTarefa; titulo: string }>({ quando: "", tipo: "RETORNO", titulo: "" });
  useEffect(() => setMarcas(f.marcas), [f]);
  const mudarMarca = (k: keyof Ficha["marcas"], v: boolean) => { const m = { ...marcas, [k]: v }; setMarcas(m); apiMesa.marcar(f.cpf, m); };
  const tel = soDigitos(f.celular);
  async function registrar(tipo: "LIGACAO" | "MENSAGEM" | "VIDEO" | "NOTA", texto: string) { await apiMesa.registrar(f.cpf, tipo, texto); recarregar(); }
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xl font-bold text-titulo">{f.nome}</p>
            <p className="text-sm">CPF {mascaraCpf(f.cpf)} · nasc. {new Date(f.nascimento + "T12:00").toLocaleDateString("pt-BR")} · {f.email ?? "sem e-mail"}</p>
            <p className="text-sm">{SETORES[f.setor]} · {f.responsavel}</p>
          </div>
          <select value={f.statusCaso} onChange={(e) => apiMesa.mudarStatus(f.cpf, e.target.value as StatusCaso).then(recarregar)}
            className="h-10 rounded-xl border border-borda bg-white px-2 text-sm font-semibold text-titulo">
            {Object.entries(STATUS_CASO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Marca3 rotulo="Blacklist" perigo valor={marcas.blacklist} onMudar={(v) => mudarMarca("blacklist", v)} />
          <Marca3 rotulo="Biometria TSE" valor={marcas.biometriaTse} onMudar={(v) => mudarMarca("biometriaTse", v)} />
          <Marca3 rotulo="Tem Meu INSS" valor={marcas.temMeuInss} onMudar={(v) => mudarMarca("temMeuInss", v)} />
        </div>
        {marcas.blacklist && <p className="flex items-center gap-2 rounded-lg bg-erro-suave p-2 text-sm text-erro"><ShieldAlert className="h-4 w-4" /> Cliente em blacklist: não ofertar.</p>}
        <div className="flex flex-wrap gap-2">
          <a href={`https://wa.me/55${tel}`} target="_blank" rel="noopener noreferrer" onClick={() => registrar("MENSAGEM", "Abriu conversa no WhatsApp")}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
          <a href={`tel:+55${tel}`} onClick={() => registrar("LIGACAO", "Ligação iniciada")}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><Phone className="h-4 w-4" /> Ligar</a>
          <button type="button" onClick={() => { const u = salaVideo(); window.open(u, "_blank", "noopener"); registrar("VIDEO", `Sala de vídeo criada: ${u}`); }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><Video className="h-4 w-4" /> Vídeo</button>
        </div>
      </Card>

      <Card className="space-y-2">
        <CardTitle>Agendar próxima tarefa</CardTitle>
        <div className="grid gap-2 sm:grid-cols-[1fr_150px_190px]">
          <input value={novo.titulo} onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} placeholder="O que fazer (ex.: ligar para ofertar)"
            className="h-10 rounded-xl border border-borda px-3 text-sm" />
          <select value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value as TipoTarefa })} className="h-10 rounded-xl border border-borda bg-white px-2 text-sm">
            {Object.entries(TIPOS_TAREFA).map(([k, v]) => <option key={k} value={k}>{v.rotulo}</option>)}
          </select>
          <input type="datetime-local" value={novo.quando} onChange={(e) => setNovo({ ...novo, quando: e.target.value })} className="h-10 rounded-xl border border-borda px-2 text-sm" />
        </div>
        <Button className="h-10 text-sm" disabled={!novo.titulo.trim() || !novo.quando}
          onClick={() => apiMesa.agendar({ cpf: f.cpf, tipo: novo.tipo, titulo: novo.titulo.trim(), quando: new Date(novo.quando).toISOString() })
            .then(() => { setNovo({ quando: "", tipo: "RETORNO", titulo: "" }); aoAgendar(); })}>
          <Plus className="h-4 w-4" /> Agendar
        </Button>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-2">
          <CardTitle>Benefícios</CardTitle>
          {f.beneficios.map((b) => (
            <p key={b.nbFinal} className="text-sm"><b className="text-titulo">{b.especie}</b> · final {b.nbFinal}<br />Margem livre {moeda(b.margemLivre)}{b.margemCartao != null ? ` · cartão ${moeda(b.margemCartao)}` : ""}{b.banco ? ` · recebe no ${b.banco}` : ""}</p>
          ))}
        </Card>
        <Card className="space-y-2">
          <CardTitle>Contratos ativos</CardTitle>
          {f.contratos.map((c, i) => (
            <p key={i} className="text-sm"><b className="text-titulo">{c.banco}</b> · {moeda(c.parcela)} · {c.pagas}/{c.prazo} pagas · saldo {moeda(c.saldo)}</p>
          ))}
        </Card>
      </div>

      <Card className="space-y-2">
        <CardTitle>Pedidos</CardTitle>
        {f.pedidos.map((p) => <p key={p.protocolo} className="text-sm"><b className="text-titulo">{p.protocolo}</b> · {p.status} · {moeda(p.valor)} em {p.prazo}x{p.parceiro ? ` · ${p.parceiro}` : ""}</p>)}
      </Card>

      <Card className="space-y-3">
        <CardTitle>Linha do tempo</CardTitle>
        <div className="flex gap-2">
          <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Anotar (ex.: cliente pediu retorno depois das 14h)" className="h-10 flex-1 rounded-xl border border-borda px-3 text-sm" />
          <Button variante="secundario" className="h-10 text-sm" disabled={!nota.trim()} onClick={() => registrar("NOTA", nota.trim()).then(() => setNota(""))}>Anotar</Button>
        </div>
        <ol className="space-y-2">
          {f.linhaDoTempo.map((e, i) => (
            <li key={i} className="border-l-2 border-borda pl-3 text-sm">
              <span className="text-xs text-texto/70">{dia(e.quando)} {hora(e.quando)} · {e.tipo.toLowerCase()}{e.quem ? ` · ${e.quem}` : ""}</span><br />{e.texto}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

/** Caixa preta: regras aplicadas e tabelas por banco, para reversão (só o time vê). */
function CaixaPreta({ f }: { f: Ficha }) {
  const ic = { OK: <Check className="h-4 w-4 text-sucesso-texto" />, ALERTA: <AlertTriangle className="h-4 w-4 text-alerta-texto" />, BLOQUEOU: <XCircle className="h-4 w-4 text-erro" /> };
  return (
    <div className="space-y-4">
      <Card className="space-y-2">
        <CardTitle>Regras do motor</CardTitle>
        {f.caixaPreta.regras.map((r) => (
          <div key={r.regra} className="flex gap-2 text-sm">
            <span className="mt-0.5">{ic[r.resultado]}</span>
            <span><b className="text-titulo">{r.regra}</b><br />{r.detalhe}</span>
          </div>
        ))}
      </Card>
      <Card className="space-y-2">
        <CardTitle>Tabelas por banco</CardTitle>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-texto/70"><th className="py-1 pr-2">Banco · tabela</th><th className="px-1.5">Prazo</th><th className="px-1.5">Coef.</th><th className="px-1.5">Juros</th><th className="pl-1.5 text-right">Valor</th></tr></thead>
            <tbody>
              {f.caixaPreta.tabelas.map((t, i) => (
                <tr key={i} className={cn("border-t border-borda align-top", t.motivo && "text-texto/60")}>
                  <td className="py-1.5"><b className="text-titulo">{t.banco}</b><br />{t.tabela}{t.motivo && <><br /><span className="text-erro">{t.motivo}</span></>}</td>
                  <td className="px-1.5">{t.prazo}x</td><td className="px-1.5">{t.coeficiente.toFixed(5)}</td><td className="px-1.5">{t.taxa != null ? `${t.taxa.toFixed(2)}%` : "-"}</td>
                  <td className="whitespace-nowrap pl-1.5 text-right font-semibold">{t.valor ? moeda(t.valor) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default function Mesa() {
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [aba, setAba] = useState<"dia" | "agenda">("dia");
  const [setor, setSetor] = useState<Setor | "">("");
  const [busca, setBusca] = useState("");
  const [cpf, setCpf] = useState<string>();
  const [ficha, setFicha] = useState<Ficha>();
  const [achados, setAchados] = useState<{ cpf: string; nome: string }[]>([]);
  useEffect(() => {
    if (busca.trim().length < 3) { setAchados([]); return; }
    const t = setTimeout(() => apiMesa.busca(busca.trim()).then(setAchados).catch(() => setAchados([])), 350);
    return () => clearTimeout(t);
  }, [busca]);
  const carregar = () => apiMesa.tarefas().then(setTarefas);
  useEffect(() => { carregar(); }, []);
  useEffect(() => { if (cpf) apiMesa.ficha(cpf).then(setFicha); }, [cpf]);
  const recarregarFicha = () => { if (cpf) apiMesa.ficha(cpf).then(setFicha); carregar(); };

  const visiveis = useMemo(() => tarefas.filter((t) => (!setor || t.setor === setor)
    && (!busca || t.cliente.nome.toLowerCase().includes(busca.toLowerCase()) || t.cliente.cpf.includes(soDigitos(busca) || "§"))), [tarefas, setor, busca]);
  const porStatus = useMemo(() => {
    const m = new Map<StatusCaso, number>();
    new Map(tarefas.filter((t) => !t.feita).map((t) => [t.cliente.cpf, t.statusCaso])).forEach((s) => m.set(s, (m.get(s) ?? 0) + 1));
    return [...m.entries()];
  }, [tarefas]);
  const abrir = (t: Tarefa) => { setCpf(t.cliente.cpf); setAba(aba); };

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-borda bg-white">
        <div className="flex h-16 items-center gap-4 px-4">
          <Marca area="Mesa" />
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-texto/60" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou CPF"
              className="h-10 w-full rounded-xl border border-borda pl-9 pr-3 text-sm" />
            {achados.length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-30 max-h-72 overflow-y-auto rounded-xl border border-borda bg-white p-1 shadow-lg">
                {achados.map((a) => (
                  <button key={a.cpf} type="button" onClick={() => { setCpf(a.cpf); setBusca(""); }}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-gelo">
                    <b className="text-titulo">{a.nome}</b> · {mascaraCpf(a.cpf)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <select value={setor} onChange={(e) => setSetor(e.target.value as Setor | "")} className="h-10 rounded-xl border border-borda bg-white px-2 text-sm">
            <option value="">Todos os setores</option>
            {Object.entries(SETORES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="flex gap-2 overflow-x-auto px-4 pb-2">
          {porStatus.map(([s, n]) => (
            <span key={s} className="whitespace-nowrap rounded-full bg-bloco px-2.5 py-1 text-xs font-semibold text-titulo">{STATUS_CASO[s]} · {n}</span>
          ))}
        </div>
      </header>
      <div className="grid gap-4 p-4 xl:grid-cols-[340px_minmax(0,1fr)_400px]">
        <aside className="space-y-3">
          <div className="flex rounded-xl border border-borda bg-white p-1 text-sm">
            {([["dia", "Meu dia", ListTodo], ["agenda", "Agenda", CalendarDays]] as const).map(([v, t, I]) => (
              <button key={v} type="button" onClick={() => setAba(v)}
                className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-semibold", aba === v ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>
                <I className="h-4 w-4" /> {t}
              </button>
            ))}
          </div>
          {aba === "dia" ? (
            <MeuDia tarefas={visiveis} aberta={cpf} abrir={abrir} concluir={(t) => apiMesa.concluir(t.id).then(carregar)} />
          ) : (
            <p className="text-sm">A agenda da semana abre ao lado. Clique numa tarefa para abrir a ficha.</p>
          )}
        </aside>
        <main className="min-w-0 space-y-4">
          {aba === "agenda" && <Agenda tarefas={visiveis} abrir={abrir} />}
          {ficha ? <FichaCliente f={ficha} recarregar={recarregarFicha} aoAgendar={carregar} />
            : aba === "dia" && <Card><p className="text-sm">Escolha uma tarefa em &ldquo;Meu dia&rdquo; para abrir a ficha do cliente.</p></Card>}
        </main>
        <aside>{ficha && <CaixaPreta f={ficha} />}</aside>
      </div>
    </div>
  );
}
