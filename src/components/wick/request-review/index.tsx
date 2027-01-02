import { t } from "@/lib/i18n";
import { ArrowLeft, MapPin, Pencil, Send } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import type { Insumo, NovaReposicaoInput } from "@/lib/api";
import { packaging, supplyImage, cartName, quantityLabel } from "@/lib/reposicao/presentation";

interface RequestHeaderProps {
  title: string;
  onBack: (() => void) | undefined;
  disabled?: boolean;
}

export function RequestHeader({ title, onBack, disabled }: RequestHeaderProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [title]);

  return (
    <header className="grid min-h-11 grid-cols-[44px_1fr_44px] items-center">
      {onBack && (
        <button
          className="grid size-11 cursor-pointer place-items-center rounded-full bg-card hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
          aria-label={t("Back", "Voltar", "Volver")}
          type="button"
          disabled={disabled}
          onClick={onBack}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
      )}
      <h1 ref={heading} tabIndex={-1} className="col-start-2 text-center text-[19px] outline-none">
        {title}
      </h1>
    </header>
  );
}

interface RequestReviewProps {
  request: NovaReposicaoInput;
  catalog: Insumo[];
  endereco: string | null;
  sending: boolean;
  onEdit: () => void;
  onSend: () => void;
}

export function RequestReview({
  request,
  catalog,
  endereco,
  sending,
  onEdit,
  onSend,
}: RequestReviewProps) {
  const urgent = request.prioridade === "urgente";
  return (
    <section
      aria-label={t("Request review", "Revisão do pedido", "Resumen de la solicitud")}
      className="wick-new-request"
    >
      <RequestHeader
        title={t("Review request", "Revisar pedido", "Revisar solicitud")}
        onBack={onEdit}
        disabled={sending}
      />
      <ul
        className="mt-8.5 space-y-3"
        aria-label={t("Requested supplies", "Insumos do pedido", "Insumos solicitados")}
      >
        {request.itens.map((item, index) => {
          const supply = catalog.find((i) => i.id === item.insumoId);
          return (
            <li
              key={`${item.insumoId}-${index}`}
              className="flex items-center gap-4 rounded-4xl bg-primary p-4 text-white"
            >
              <img
                src={supplyImage(supply?.nome ?? "")}
                alt=""
                className="size-20.5 shrink-0 rounded-2xl bg-primary-foreground object-contain"
              />
              <div>
                <h2 className="text-xl leading-tight">
                  {supply
                    ? quantityLabel({ ...supply, quantidade: item.quantidade })
                    : t("Unavailable supply", "Insumo indisponível", "Insumo no disponible")}
                </h2>
                {supply && <p className="mt-2.5 text-[15px]">{packaging(supply.unidadeMedida)}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      <h2 className="mt-9 mb-4 text-[19px]">
        {t("Delivery location", "Destino da entrega", "Destino de entrega")}
      </h2>
      <div className="flex min-h-22 items-center gap-4 rounded-[18px] border border-(--request-line) bg-card p-4">
        <div className="grid size-11.5 shrink-0 place-items-center rounded-full bg-(--request-yellow)">
          <MapPin aria-hidden="true" size={20} />
        </div>
        <div>
          <p className="text-[17px] font-bold">{cartName(request.local)}</p>
          {endereco && <p className="text-[15px] text-(--request-caption)">{endereco}</p>}
        </div>
      </div>

      <dl className="mt-4.75 divide-y divide-(--request-line) rounded-[18px] border border-(--request-line) bg-card px-4.25 py-2 text-[15px] [&_dd]:text-right [&_dd]:text-base [&_dd]:font-bold [&_div]:flex [&_div]:min-h-13.5 [&_div]:items-center [&_div]:justify-between [&_div]:gap-3 [&_dt]:text-(--request-caption)">
        <div>
          <dt>{t("Requested by", "Solicitante", "Solicitante")}</dt>
          <dd>{request.solicitante}</dd>
        </div>
        <div>
          <dt>{t("Stock", "Estoque", "Existencias")}</dt>
          <dd>
            {urgent
              ? t("Out of stock", "Acabou", "Agotado")
              : t("Running low", "Acabando", "Queda poco")}
          </dd>
        </div>
        <div>
          <dt>{t("Priority", "Prioridade", "Prioridad")}</dt>
          <dd className={urgent ? "text-(--request-alert)" : undefined}>
            {urgent ? t("Urgent", "Urgente", "Urgente") : t("Normal", "Normal", "Normal")}
          </dd>
        </div>
        {request.observacao && (
          <div className="py-3">
            <dt>{t("Note", "Observação", "Nota")}</dt>
            <dd className="whitespace-pre-wrap">{request.observacao}</dd>
          </div>
        )}
      </dl>
      <button
        type="button"
        className="mx-auto mt-9 mb-7 flex cursor-pointer items-center justify-center gap-3 text-[15px] font-bold text-(--request-alert) disabled:cursor-not-allowed disabled:opacity-60"
        onClick={onEdit}
        disabled={sending}
      >
        <Pencil aria-hidden="true" size={17} />
        {t("Edit request", "Editar pedido", "Editar solicitud")}
      </button>
      <Button
        type="button"
        className="send-request mt-auto cursor-pointer"
        onClick={onSend}
        disabled={sending}
      >
        <Send aria-hidden="true" className="size-5!" />
        {sending
          ? t("Sending…", "Enviando…", "Enviando…")
          : t("Send to central team", "Enviar à central", "Enviar al equipo central")}
      </Button>
    </section>
  );
}
