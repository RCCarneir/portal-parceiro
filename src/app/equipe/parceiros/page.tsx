"use client";
import { useEffect, useState } from "react";
import { Plus, UserPlus } from "lucide-react";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { Organizacao } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/** Tela interna (equipe Carrera Carneiro): cadastra parceiros e agentes. */
export default function AdminParceiros() {
  const [orgs, setOrgs] = useState<Organizacao[]>([]);
  useEffect(() => { api.organizacoes().then(setOrgs); }, []);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-borda bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <Marca />
          <span className="rounded-full bg-gelo px-3 py-1 text-xs font-semibold text-marca">Administração</span>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-titulo">Parceiros e agentes</h1>
          <Button className="h-11 text-base"><Plus className="h-5 w-5" /> Novo parceiro</Button>
        </div>
        {orgs.map((o) => (
          <Card key={o.id} className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-lg font-bold text-titulo">{o.nome}</p>
                <p className="text-sm">CNPJ {o.cnpj}</p>
              </div>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", o.ativa ? "bg-sucesso-suave text-sucesso-texto" : "bg-bloco")}>
                {o.ativa ? "Ativo" : "Inativo"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-texto/80">
                  <tr><th className="py-2 font-semibold">Nome</th><th className="font-semibold">E-mail</th><th className="font-semibold">Papel</th><th className="font-semibold">Situação</th></tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {o.agentes.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 font-medium text-titulo">{a.nome}</td>
                      <td>{a.email}</td>
                      <td>{a.papel === "GESTOR" ? "Gestor" : "Agente"}</td>
                      <td>{a.ativo ? "Ativo" : "Bloqueado"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button variante="secundario" className="h-10 text-sm"><UserPlus className="h-4 w-4" /> Convidar agente</Button>
          </Card>
        ))}
      </main>
    </div>
  );
}
