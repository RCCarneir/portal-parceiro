import Image from "next/image";
import { cn } from "@/lib/utils";

/** Logo oficial Carrera Carneiro (PNG enviado em 10/12). `claro` = versão para fundo azul. */
export function Marca({ claro = false, className, area = "Portal do parceiro" }: { claro?: boolean; className?: string; area?: string }) {
  return (
    <span className={cn("inline-flex flex-col", className)}>
      <Image
        src={claro ? "/marca/logo-horizontal-claro.png" : "/marca/logo-horizontal.png"}
        alt="Carrera Carneiro"
        width={751}
        height={123}
        priority
        className="h-7 w-auto"
      />
      <span className={cn("mt-1 pl-[52px] text-[10px] font-semibold uppercase tracking-[0.16em]", claro ? "text-white/80" : "text-texto")}>
        {area}
      </span>
    </span>
  );
}
