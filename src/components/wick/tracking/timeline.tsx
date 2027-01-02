import { Check, PackageCheck, PackageOpen, Send, Truck } from "lucide-react";

import type { Reposicao } from "@/lib/api";
import { localTime, t } from "@/lib/i18n";
import { ETAPAS_DO_FLUXO } from "@/lib/reposicao/regras";

const icons = {
  solicitada: Send,
  assumida: PackageOpen,
  despachada: Truck,
  recebida: PackageCheck,
};

export function Timeline({
  order,
  labels,
}: {
  order: Reposicao;
  labels: Record<Reposicao["status"], string>;
}) {
  const claim = order.historico.find((e) => e.status === "assumida");
  const assignee = order.responsavel ?? claim?.por;
  const courier = order.courierName;
  const eta = order.estimatedArrivalAt ? localTime(order.estimatedArrivalAt) : null;
  const notes = {
    solicitada: order.solicitante,
    assumida: assignee
      ? t(
          assignee + " claimed the request.",
          assignee + " assumiu o pedido.",
          assignee + " aceptó la solicitud.",
        )
      : t("Waiting for the central team.", "Aguardando a central.", "Esperando al equipo central."),
    despachada: courier
      ? t(
          courier + " is on the way.",
          courier + " saiu para a entrega.",
          courier + " salió para la entrega.",
        )
      : t("Waiting for dispatch.", "Aguardando a saída.", "Esperando el envío."),
    recebida: eta
      ? t(
          "Estimated arrival at " + eta + ".",
          "Previsão para " + eta + ".",
          "Llegada prevista a las " + eta + ".",
        )
      : t("Confirm at the cart.", "Confirmação no carrinho.", "Confirmación en el carrito."),
  };

  return (
    <ol
      className="tracking-card mt-4.5 px-4.25 py-5"
      aria-label={t("Request progress", "Andamento do pedido", "Progreso de la solicitud")}
    >
      {ETAPAS_DO_FLUXO.map((stage) => {
        if (stage === "cancelada") return null;
        const event = order.historico.find((e) => e.status === stage);
        const current = stage === order.status;
        const completed = Boolean(event) && !current;
        const Icon = completed ? Check : icons[stage];
        return (
          <li
            key={stage}
            className="tracking-step"
            aria-current={current ? "step" : undefined}
            data-completed={completed}
          >
            <span className="tracking-step-icon">
              <Icon size={18} aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <strong className="leading-tight">{labels[stage]}</strong>
                {event && (
                  <time
                    dateTime={event.em}
                    className="text-sm font-semibold tabular-nums text-(--tracking-caption)"
                  >
                    {localTime(event.em)}
                  </time>
                )}
              </div>
              <p className="mt-1 text-sm text-(--tracking-caption)">{notes[stage]}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
