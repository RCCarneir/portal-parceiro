import type { Oferta } from "./tipos";

export type ModoSimulacao = "limite" | "credito" | "parcela";

/** Mesmo coeficiente do motor: parcela = valor x coef. Nunca passa do máximo do prazo. */
export function ajustarOferta(o: Oferta, modo: ModoSimulacao, alvo: number) {
  const coef = o.valorLiberado > 0 ? o.parcela / o.valorLiberado : 0;
  if (modo === "limite" || !alvo || alvo <= 0 || coef <= 0) return { ...o, cabe: true };
  if (modo === "credito") {
    const cabe = alvo <= o.valorLiberado + 0.005;
    const valor = Math.min(alvo, o.valorLiberado);
    return { ...o, valorLiberado: round(valor), parcela: round(valor * coef), cabe };
  }
  const cabe = alvo <= o.parcela + 0.005;
  const valor = Math.min(alvo / coef, o.valorLiberado);
  return { ...o, valorLiberado: round(valor), parcela: round(valor * coef), cabe };
}

const round = (n: number) => Math.round(n * 100) / 100;

export function lerValor(s: string) {
  const n = Number(s.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}
