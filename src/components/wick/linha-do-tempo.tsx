import { Check, X } from "lucide-react";

import type { Reposicao, StatusReposicao } from "@/lib/api";
import { formatarDataHora } from "@/lib/formato";
import { ETAPAS_DO_FLUXO, ROTULO_STATUS } from "@/lib/reposicao/regras";
import { cn } from "@/lib/utils";

function resolverEventoEtapa(reposicao: Reposicao, etapa: StatusReposicao) {
  const correspondentes = reposicao.historico.filter((e) => e.status === etapa);
  if (correspondentes.length === 0) return undefined;
  if (correspondentes.length === 1) return correspondentes[0];

  return [...correspondentes].sort((a, b) => {
    const ta = Date.parse(a.em);
    const tb = Date.parse(b.em);
    if (Number.isNaN(ta) || Number.isNaN(tb)) return b.em.localeCompare(a.em);
    return tb - ta;
  })[0];
}

function formatarTimestampSeguro(valor: string): string {
  const parsed = Date.parse(valor);
  if (Number.isNaN(parsed)) return valor;
  return formatarDataHora(valor);
}

/** Etapas da reposição, com quem fez cada uma e quando. */
export function LinhaDoTempo({ reposicao }: { reposicao: Reposicao }) {
  const etapas: readonly StatusReposicao[] =
    reposicao.status === "cancelada"
      ? ["solicitada", "cancelada"]
      : ETAPAS_DO_FLUXO.filter((etapa) => etapa !== "cancelada");

  return (
    <ol
      aria-label={`Andamento da ${reposicao.codigo}`}
      className="grid gap-x-2 gap-y-3 sm:grid-flow-col sm:auto-cols-fr"
    >
      {etapas.map((etapa, indice) => {
        const evento = resolverEventoEtapa(reposicao, etapa);
        const feita = evento !== undefined;
        const atual = reposicao.status === etapa;
        const cancelada = etapa === "cancelada";

        return (
          <li
            key={etapa}
            aria-current={atual ? "step" : undefined}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5 sm:grid-cols-1 sm:gap-1.5"
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                  cancelada && "border-status-cancelada-foreground bg-status-cancelada",
                  feita && !cancelada && "border-primary bg-primary text-primary-foreground",
                  !feita && !cancelada && "border-input bg-card text-muted-foreground",
                  atual && !cancelada && "ring-2 ring-primary/30 ring-offset-1",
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
                  feita || atual ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {ROTULO_STATUS[etapa]}
              </p>
              {evento ? (
                <p className="text-xs text-muted-foreground">
                  {evento.em ? (
                    <time dateTime={evento.em} className="whitespace-nowrap tabular-nums">
                      {formatarTimestampSeguro(evento.em)}
                    </time>
                  ) : null}
                  {evento.em && evento.por ? <span className="sm:hidden"> · </span> : null}
                  {evento.por ? <span className="sm:block sm:truncate">{evento.por}</span> : null}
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
