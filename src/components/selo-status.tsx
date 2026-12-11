import { STATUS } from "@/lib/status";
import type { StatusPedido } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export function SeloStatus({ status, className }: { status: StatusPedido; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", s.selo, className)}>
      {s.rotulo}
    </span>
  );
}
