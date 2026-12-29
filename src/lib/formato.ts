export const moeda = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const soDigitos = (s: string) => s.replace(/\D/g, "");

export function mascaraCpf(s: string) {
  const d = soDigitos(s).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function mascaraCelular(s: string) {
  const d = soDigitos(s).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** CPF mostrado na tela: só os 3 do meio, como pede a regra de privacidade. */
export function cpfOculto(cpf: string) {
  const d = soDigitos(cpf);
  return d.length === 11 ? `***.${d.slice(3, 6)}.***-**` : "***";
}

export function cpfValido(cpf: string) {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export const celularValido = (s: string) => /^\d{2}9\d{8}$/.test(soDigitos(s));

export const dataCurta = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Pedido com linhas: total de hoje (novo + troco) e o aumento à parte. */
export function totaisDasLinhas(linhas?: { tipo: string; valor?: number; troco?: number }[] | null) {
  const ls = linhas ?? [];
  const hoje = ls.reduce((t, l) => t + (l.tipo === "NOVO" ? l.valor ?? 0 : l.tipo === "PORTABILIDADE" ? l.troco ?? 0 : 0), 0);
  const aumento = ls.reduce((t, l) => t + (l.tipo === "AUMENTO" ? l.valor ?? 0 : 0), 0);
  return { hoje: Math.round(hoje * 100) / 100, aumento: Math.round(aumento * 100) / 100, qtd: ls.length };
}

export function mascaraCnpj(s: string) {
  const d = soDigitos(s).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

export function cnpjValido(cnpj: string) {
  const d = soDigitos(cnpj);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = pesos.reduce((a, p, i) => a + Number(d[i]) * p, 0);
    return s % 11 < 2 ? 0 : 11 - (s % 11);
  };
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
}
