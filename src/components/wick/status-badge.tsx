import type { StatusReposicao } from "@/lib/api";
import { ROTULO_STATUS } from "@/lib/reposicao/regras";
import { cn } from "@/lib/utils";

const CORES: Record<StatusReposicao, string> = {
  solicitada: "bg-status-solicitada text-status-solicitada-foreground",
  assumida: "bg-status-assumida text-status-assumida-foreground",
  despachada: "bg-status-despachada text-status-despachada-foreground",
  recebida: "bg-status-recebida text-status-recebida-foreground",
  cancelada: "bg-status-cancelada text-status-cancelada-foreground",
};

export function StatusBadge({
  status,
  className,
}: {
  status: StatusReposicao;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        CORES[status],
        className,
      )}
    >
      {ROTULO_STATUS[status]}
    </span>
  );
}
