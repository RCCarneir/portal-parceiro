import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variante = "acao" | "secundario" | "fantasma";

export interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  carregando?: boolean;
}

export const estilosBotao = (variante: Variante = "acao", className?: string) =>
  cn(
    "inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-[17px] font-bold transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-digital focus-visible:ring-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variante === "acao" && "bg-acao text-white hover:bg-acao-hover",
    variante === "secundario" && "border border-borda bg-white text-marca hover:bg-gelo",
    variante === "fantasma" && "text-marca hover:bg-gelo",
    className,
  );

export const Button = forwardRef<HTMLButtonElement, BotaoProps>(
  ({ className, variante = "acao", carregando, children, disabled, ...props }, ref) => (
    <button ref={ref} className={estilosBotao(variante, className)} disabled={disabled || carregando} {...props}>
      {carregando && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  ),
);
Button.displayName = "Button";
