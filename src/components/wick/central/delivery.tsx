import { duration, quantityLabel as quantity } from "@/lib/reposicao/presentation";
import { t, getLocale } from "@/lib/i18n";
import {
  ArrowLeft,
  Bell,
  CircleCheck,
  Clock3,
  Inbox,
  MapPin,
  PackageCheck,
  Truck,
  UserCheck,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import type { Reposicao } from "@/lib/api";

import {
  dateTime,
  destination,
  time,
  initials,
  orderNumber,
  cartLabel,
  suggestedArrival,
} from "./presentation";
import { OrderSummary } from "./order";

export type DeliveryInfo = { courierName: string; estimatedArrivalAt: string };

function Items({ r, label }: { r: Reposicao; label: string }) {
  return (
    <div>
      <dt>
        <PackageCheck size={20} />
        {label}
      </dt>
      <dd>
        {r.itens.map((i) => (
          <div key={i.insumoId}>{quantity(i)}</div>
        ))}
      </dd>
    </div>
  );
}

export function Dispatch({
  r,
  now,
  back,
  send,
  pending,
  error,
}: {
  r: Reposicao;
  now: number;
  back: () => void;
  send: (details: DeliveryInfo) => void;
  pending: boolean;
  error: string;
}) {
  const [name, setName] = useState("");
  const [arrival, setArrival] = useState(() => suggestedArrival());
  const [review, setReview] = useState<DeliveryInfo | null>(null);
  const [validationError, setValidationError] = useState("");
  const titleRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const arrivalRef = useRef<HTMLInputElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (review) {
      send(review);
      return;
    }
    if (!name.trim()) {
      setValidationError(
        t(
          "Enter the courier’s name.",
          "Informe quem vai fazer a entrega.",
          "Indica quién hará la entrega.",
        ),
      );
      nameRef.current?.focus();
      return;
    }
    if (!(Date.parse(arrival) > Date.now())) {
      setValidationError(
        t(
          "Choose an arrival time in the future.",
          "Escolha uma previsão de chegada futura.",
          "Elige una hora de llegada futura.",
        ),
      );
      arrivalRef.current?.focus();
      return;
    }
    setValidationError("");
    setReview({
      courierName: name.trim(),
      estimatedArrivalAt: new Date(arrival).toISOString(),
    });
    titleRef.current?.focus();
  }

  return (
    <div className="cw-columns cw-dispatch">
      <aside className="cw-card cw-compact">
        <OrderSummary r={r} compact />
      </aside>
      <form onSubmit={submit} className="cw-card cw-panel">
        <header>
          <h2 ref={titleRef} tabIndex={-1}>
            {review
              ? t("Confirm dispatch", "Confirmar a saída", "Confirmar la salida")
              : t("Prepare dispatch", "Preparar envio", "Preparar envío")}
          </h2>
          <p>
            {review
              ? t(
                  "Check the delivery details before notifying the cart.",
                  "Confira a entrega antes de avisar o carrinho.",
                  "Revisa la entrega antes de avisar al carrito.",
                )
              : t(
                  "Enter the courier’s name and estimated arrival time.",
                  "Informe quem vai levar o pedido e a previsão de chegada.",
                  "Indica quién hará la entrega y la hora estimada de llegada.",
                )}
          </p>
        </header>
        <h3>{t("Delivery", "Entrega", "Entrega")}</h3>
        {review ? (
          <div className="cw-delivery">
            <div>
              <span className="cw-circle cw-yellow">{initials(review.courierName)}</span>
              <div>
                <strong>{review.courierName}</strong>
                <small>
                  {t("Dispatch courier", "Entregador da central", "Repartidor de la central")}
                </small>
              </div>
            </div>
            <div>
              <span>
                <Clock3 size={18} />{" "}
                {t("Estimated arrival", "Chegada prevista", "Llegada prevista")}
              </span>
              <strong>{time(review.estimatedArrivalAt)}</strong>
              {new Date(review.estimatedArrivalAt).toDateString() !==
                new Date(now).toDateString() && (
                <small>{new Date(review.estimatedArrivalAt).toLocaleDateString(getLocale())}</small>
              )}
            </div>
          </div>
        ) : (
          <div className="cw-fields">
            <label>
              {t("Courier", "Entregador", "Repartidor")}
              <input
                ref={nameRef}
                required
                placeholder={t("Courier’s name", "Nome do entregador", "Nombre del repartidor")}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setValidationError("");
                }}
              />
            </label>
            <label>
              {t("Estimated arrival", "Chegada prevista", "Llegada prevista")}
              <input
                ref={arrivalRef}
                required
                type="datetime-local"
                value={arrival}
                onChange={(e) => {
                  setArrival(e.target.value);
                  setValidationError("");
                }}
              />
            </label>
          </div>
        )}
        {validationError && (
          <p role="alert" className="cw-error">
            {validationError}
          </p>
        )}
        <dl className="cw-data">
          <Items
            r={r}
            label={
              r.itens.length === 1
                ? t("Item prepared", "Item separado", "Artículo preparado")
                : t("Items prepared", "Itens separados", "Artículos preparados")
            }
          />
          <div>
            <dt>
              <MapPin size={20} />
              {t("Destination", "Destino", "Destino")}
            </dt>
            <dd>
              {cartLabel(r)}
              {r.locationAddress && " · " + r.locationAddress}
            </dd>
          </div>
          <div>
            <dt>
              <Truck size={20} />
              {t("Departure", "Saída da central", "Salida de la central")}
            </dt>
            <dd>
              {t("Now, at", "Agora, às", "Ahora, a las")} {time(now)}
            </dd>
          </div>
        </dl>
        <div className="cw-notice cw-yellow">
          <Bell size={22} />
          <div>
            <strong>{t("Cart notification", "Aviso ao carrinho", "Aviso al carrito")}</strong>
            <p>
              {r.solicitante.split(" ")[0]}{" "}
              {t(
                "will see the courier’s name and arrival estimate in the app.",
                "vai ver o nome do entregador e a previsão de chegada no aplicativo.",
                "verá el nombre del repartidor y la hora estimada de llegada en la aplicación.",
              )}
            </p>
          </div>
        </div>
        {error && (
          <p role="alert" className="cw-error">
            {error}
          </p>
        )}
        <footer className="cw-buttons">
          <button
            type="button"
            className="cw-button"
            disabled={pending}
            onClick={() => {
              if (review) {
                setReview(null);
                titleRef.current?.focus();
              } else back();
            }}
          >
            <ArrowLeft size={20} />
            {t("Back", "Voltar", "Volver")}
          </button>
          <button type="submit" disabled={pending} className="cw-button cw-primary">
            <Truck size={20} />
            {pending
              ? t("Confirming…", "Confirmando…", "Confirmando…")
              : review
                ? t("Confirm dispatch", "Confirmar saída", "Confirmar salida")
                : t("Review dispatch", "Revisar envio", "Revisar envío")}
          </button>
        </footer>
      </form>
    </div>
  );
}

export function Receipt({
  r,
  network,
  queue,
  history,
}: {
  r: Reposicao;
  network: string;
  queue: () => void;
  history: () => void;
}) {
  const event = r.historico.find((e) => e.status === "recebida");
  const end = event?.em ?? r.atualizadaEm;
  const difference = r.estimatedArrivalAt
    ? Math.round((Date.parse(end) - Date.parse(r.estimatedArrivalAt)) / 60_000)
    : null;
  const offset = Math.abs(difference ?? 0) + " min";
  const timing =
    difference === null
      ? ""
      : difference === 0
        ? t(" on time", " no horário previsto", " a tiempo")
        : " " +
          offset +
          (difference < 0
            ? t(" early", " antes do previsto", " antes de lo previsto")
            : t(" late", " depois do previsto", " después de lo previsto"));
  return (
    <div className="cw-columns cw-dispatch">
      <aside className="cw-card cw-compact">
        <OrderSummary r={r} compact />
      </aside>
      <article className="cw-card cw-panel">
        <header>
          <h2>{t("Delivery complete", "Entrega concluída", "Entrega completada")}</h2>
          <p>
            {network}{" "}
            {t("· Receipt for request", "· Comprovante do pedido", "· Comprobante del pedido")}{" "}
            {orderNumber(r)}
          </p>
        </header>
        <div className="cw-notice cw-green">
          <CircleCheck size={23} />
          <div>
            <strong>
              {event?.por ?? r.solicitante} {t("confirmed at", "confirmou às", "confirmó a las")}{" "}
              {time(end)}.
            </strong>
            <p>
              {destination(r)}{" "}
              {t(
                "received the full order",
                "recebeu o pedido completo",
                "recibió el pedido completo",
              )}
              {timing}.
            </p>
          </div>
        </div>
        <dl className="cw-data">
          <Items r={r} label={t("Quantity received", "Quantidade recebida", "Cantidad recibida")} />
          <div>
            <dt>
              <UserCheck size={20} />
              {t("Prepared by", "Separação", "Preparación")}
            </dt>
            <dd>{r.responsavel ?? "—"}</dd>
          </div>
          <div>
            <dt>
              <Truck size={20} />
              {t("Delivery", "Entrega", "Entrega")}
            </dt>
            <dd>{r.courierName ?? "—"}</dd>
          </div>
          <div>
            <dt>
              <Clock3 size={20} />
              {t("Estimated arrival", "Chegada prevista", "Llegada prevista")}
            </dt>
            <dd>{r.estimatedArrivalAt ? dateTime(r.estimatedArrivalAt) : "—"}</dd>
          </div>
        </dl>
        <div className="cw-between cw-time">
          <div>
            <strong>{t("Total time", "Tempo total", "Tiempo total")}</strong>
            <p>
              {dateTime(r.criadaEm)} – {dateTime(end)}
            </p>
          </div>
          <strong>{duration(r.criadaEm, end)}</strong>
        </div>
        <footer className="cw-buttons">
          <button className="cw-button" onClick={history}>
            <ArrowLeft size={20} />
            {t("History", "Histórico", "Historial")}
          </button>
          <button className="cw-button cw-primary" onClick={queue}>
            <Inbox size={20} />
            {t("Back to queue", "Voltar à fila", "Volver a la cola")}
          </button>
        </footer>
      </article>
    </div>
  );
}
