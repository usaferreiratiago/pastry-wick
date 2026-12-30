import { Check, X } from "lucide-react";

import type { Reposicao, StatusReposicao } from "@/lib/api";
import { formatarDataHora } from "@/lib/formato";
import { ETAPAS_DO_FLUXO, ROTULO_STATUS } from "@/lib/reposicao/regras";
import { cn } from "@/lib/utils";

/** Etapas da reposição, com quem fez cada uma e quando. */
export function LinhaDoTempo({ reposicao }: { reposicao: Reposicao }) {
  const etapas: readonly StatusReposicao[] =
    reposicao.status === "cancelada" ? ["solicitada", "cancelada"] : ETAPAS_DO_FLUXO;

  return (
    <ol
      aria-label={`Andamento da ${reposicao.codigo}`}
      className="grid gap-x-2 gap-y-3 sm:grid-flow-col sm:auto-cols-fr"
    >
      {etapas.map((etapa, indice) => {
        const evento = reposicao.historico.find((e) => e.status === etapa);
        const feita = evento !== undefined;
        const cancelada = etapa === "cancelada";
        return (
          <li
            key={etapa}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5 sm:grid-cols-1 sm:gap-1.5"
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                  cancelada && "border-status-cancelada-foreground bg-status-cancelada",
                  feita && !cancelada && "border-primary bg-primary text-primary-foreground",
                  !feita && "border-input bg-card text-muted-foreground",
                )}
              >
                {cancelada ? (
                  <X className="size-3.5" aria-hidden="true" />
                ) : feita ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : (
                  indice + 1
                )}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "hidden h-0.5 flex-1 rounded-full sm:block",
                  indice === etapas.length - 1 && "sm:hidden",
                  feita ? "bg-primary/40" : "bg-border",
                )}
              />
            </div>
            <div className="min-w-0">
              <p
                className={cn(
                  "text-sm font-semibold",
                  feita ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {ROTULO_STATUS[etapa]}
              </p>
              {evento ? (
                <p className="text-xs text-muted-foreground">
                  <span className="whitespace-nowrap">{formatarDataHora(evento.em)}</span>
                  <span className="sm:hidden"> · </span>
                  <span className="sm:block sm:truncate">{evento.por}</span>
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Aguardando</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
