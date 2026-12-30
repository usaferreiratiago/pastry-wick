import { Flame, MapPin } from "lucide-react";
import type { ReactNode } from "react";

import type { Reposicao } from "@/lib/api";
import { formatarHaQuantoTempo, formatarQuantidade } from "@/lib/formato";

import { LinhaDoTempo } from "./linha-do-tempo";
import { StatusBadge } from "./status-badge";

export function ReposicaoCard({
  reposicao,
  mostrarLocal = false,
  acoes,
}: {
  reposicao: Reposicao;
  /** No painel da central, mostra de qual ponto veio o pedido. */
  mostrarLocal?: boolean;
  acoes?: ReactNode;
}) {
  return (
    <article
      aria-label={`Reposição ${reposicao.codigo}`}
      className="rounded-xl border bg-card p-4 shadow-card sm:p-5"
    >
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-lg leading-tight font-bold">{reposicao.codigo}</h3>
            {reposicao.prioridade === "urgente" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                <Flame className="size-3" aria-hidden="true" />
                Urgente
              </span>
            ) : null}
          </div>
          <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            {mostrarLocal ? (
              <>
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {reposicao.local} · {reposicao.solicitante} ·{" "}
                  {formatarHaQuantoTempo(reposicao.criadaEm)}
                </span>
              </>
            ) : (
              <span className="truncate">
                Pedida {formatarHaQuantoTempo(reposicao.criadaEm)}
                {reposicao.responsavel ? ` · com ${reposicao.responsavel}` : ""}
              </span>
            )}
          </p>
        </div>
        <StatusBadge status={reposicao.status} />
      </header>

      <ul className="mt-4 divide-y rounded-lg border bg-background/60">
        {reposicao.itens.map((item) => (
          <li
            key={item.insumoId}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-sm"
          >
            <span className="min-w-0 truncate">{item.nome}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {formatarQuantidade(item.quantidade, item.unidadeMedida)}
            </span>
          </li>
        ))}
      </ul>

      {reposicao.observacao ? (
        <p className="mt-3 rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">
          <span className="font-semibold">Observação: </span>
          {reposicao.observacao}
        </p>
      ) : null}

      <div className="mt-4">
        <LinhaDoTempo reposicao={reposicao} />
      </div>

      {acoes ? (
        <footer className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t pt-4">
          {acoes}
        </footer>
      ) : null}
    </article>
  );
}
