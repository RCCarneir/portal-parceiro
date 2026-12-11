import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string;
  erro?: string;
  ajuda?: ReactNode;
}

export const Campo = forwardRef<HTMLInputElement, CampoProps>(({ rotulo, erro, ajuda, id, className, ...props }, ref) => {
  const campoId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      <label htmlFor={campoId} className="block text-sm font-medium text-titulo">
        {rotulo}
      </label>
      <input
        ref={ref}
        id={campoId}
        aria-invalid={!!erro}
        className={cn(
          "h-12 w-full rounded-xl border border-borda bg-white px-4 text-base text-titulo placeholder:text-texto/50",
          "focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20",
          "read-only:bg-bloco read-only:text-texto",
          erro && "border-erro focus:border-erro focus:ring-erro/20",
          className,
        )}
        {...props}
      />
      {erro ? <p className="text-sm text-erro">{erro}</p> : ajuda ? <p className="text-sm text-texto/80">{ajuda}</p> : null}
    </div>
  );
});
Campo.displayName = "Campo";
