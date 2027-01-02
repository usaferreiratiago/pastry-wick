import type { StatusReposicao } from "@/lib/api";
import { ROTULO_STATUS } from "@/lib/reposicao/regras";
import { cn } from "@/lib/utils";

const CORES = {
  solicitada: "bg-status-solicitada text-status-solicitada-foreground",
  assumida: "bg-status-assumida text-status-assumida-foreground",
  despachada: "bg-status-despachada text-status-despachada-foreground",
  recebida: "bg-status-recebida text-status-recebida-foreground",
  cancelada: "bg-status-cancelada text-status-cancelada-foreground",
} as const satisfies Record<StatusReposicao, string>;

function resolverStatusSeguro(
  status: StatusReposicao | string | null | undefined,
): StatusReposicao {
  if (status && Object.prototype.hasOwnProperty.call(CORES, status)) {
    return status as StatusReposicao;
  }
  return "solicitada";
}

export function StatusBadge({
  status,
  className,
}: {
  status: StatusReposicao;
  className?: string;
}) {
  const safeStatus = resolverStatusSeguro(status);

  return (
    <span
      data-status={safeStatus}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        CORES[safeStatus],
        className,
      )}
    >
      {ROTULO_STATUS[safeStatus]}
    </span>
  );
}
