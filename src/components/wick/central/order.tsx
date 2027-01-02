import { Link } from "@tanstack/react-router";
import {
  quantityLabel as quantity,
  supplyImage as illustration,
  packaging,
} from "@/lib/reposicao/presentation";
import { t } from "@/lib/i18n";
import {
  ArrowLeft,
  Check,
  CircleCheck,
  Clock3,
  History,
  MapPin,
  PackageOpen,
  ReceiptText,
  Smartphone,
  TriangleAlert,
  Truck,
  UserCheck,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usandoExemploLocal, type Reposicao, type StatusReposicao } from "@/lib/api";
import { ETAPAS_DO_FLUXO } from "@/lib/reposicao/regras";
import { demoOperation } from "@/lib/api/demo-setup";
import type { Sessao } from "@/lib/sessao";

import {
  dateTime,
  destination,
  stageLabel,
  note,
  time,
  initials,
  orderNumber,
  canDispatch,
} from "./presentation";

const icons = {
  solicitada: ReceiptText,
  assumida: PackageOpen,
  despachada: Truck,
  recebida: CircleCheck,
  cancelada: Clock3,
};

export function StatusBadge({ status }: { status: StatusReposicao }) {
  return (
    <span className="cw-tag" data-stage={status}>
      {status === "solicitada" ? t("New", "Novo", "Nuevo") : stageLabel(status)}
    </span>
  );
}

function Timeline({ r }: { r: Reposicao }) {
  return (
    <ol className="cw-timeline">
      {r.historico.map((e) => {
        const Icon = icons[e.status];
        return (
          <li key={`${e.status}-${e.em}`}>
            <span className="cw-circle" data-stage={e.status}>
              <Icon size={17} />
            </span>
            <div className="grow">
              <strong>{stageLabel(e.status)}</strong>
              <small>{e.por}</small>
            </div>
            <time title={dateTime(e.em)} dateTime={e.em}>
              {time(e.em)}
            </time>
          </li>
        );
      })}
    </ol>
  );
}

function Progress({ r }: { r: Reposicao }) {
  return (
    <section className="cw-progress">
      <div className="cw-between">
        <h3>{t("Progress", "Andamento", "Progreso")}</h3>
        <span>
          {r.responsavel
            ? t("Assigned to · ", "Responsável · ", "Responsable · ") + r.responsavel
            : t("Unassigned", "Sem responsável", "Sin asignar")}
        </span>
      </div>
      <ol>
        {ETAPAS_DO_FLUXO.map((stage) => {
          const event = r.historico.find((e) => e.status === stage);
          const current = stage === r.status;
          const completed = Boolean(event && !current);
          const Icon = completed ? Check : icons[stage];
          const expected = stage === "recebida" && r.estimatedArrivalAt;
          return (
            <li
              key={stage}
              aria-current={current ? "step" : undefined}
              className={completed ? "cw-complete" : ""}
            >
              <span className="cw-circle">
                <Icon size={17} />
              </span>
              <strong>{stageLabel(stage)}</strong>
              {event ? (
                <time dateTime={event.em} title={dateTime(event.em)}>
                  {time(event.em)}
                </time>
              ) : (
                <span>
                  {expected
                    ? t("Due at ", "Previsto às ", "Previsto a las ") + time(expected)
                    : t("Pending", "Pendente", "Pendiente")}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function OrderSummary({ r, compact = false }: { r: Reposicao; compact?: boolean }) {
  const arrival = r.status === "despachada" && r.estimatedArrivalAt;
  const observation = note(r);
  const urgent = r.prioridade === "urgente";
  return (
    <>
      <header className="cw-order-title">
        <h2>
          {t("Request", "Pedido", "Pedido")} {orderNumber(r)}
        </h2>
        <StatusBadge status={r.status} />
        {!compact && (
          <time dateTime={r.criadaEm} title={dateTime(r.criadaEm)}>
            {t("Requested at", "Solicitado às", "Solicitado a las")} {time(r.criadaEm)}
          </time>
        )}
      </header>
      <div className="cw-banner">
        <ul>
          {r.itens.map((i) => (
            <li key={i.insumoId}>
              <img src={illustration(i.nome)} alt="" width="78" height="78" />
              <div>
                <strong>{quantity(i)}</strong>
                <span>{packaging(i.unidadeMedida)}</span>
              </div>
            </li>
          ))}
        </ul>
        {!compact && (
          <div className="cw-highlight">
            {arrival ? (
              <>
                <span>
                  <Truck size={18} /> {t("Due", "Previsão", "Previsión")}
                </span>
                <strong>{dateTime(arrival)}</strong>
              </>
            ) : (
              <>
                <span>
                  {urgent ? <TriangleAlert size={18} /> : <Clock3 size={18} />}{" "}
                  {urgent && observation && observation.length <= 22
                    ? t("Urgent", "Urgente", "Urgente")
                    : t("Priority", "Prioridade", "Prioridad")}
                </span>
                <strong>
                  {urgent
                    ? observation && observation.length <= 22
                      ? observation
                      : t("Urgent", "Urgente", "Urgente")
                    : t("Normal", "Normal", "Normal")}
                </strong>
              </>
            )}
          </div>
        )}
      </div>
      {observation &&
        ((compact && r.status !== "recebida") ||
          (!compact && (arrival || !urgent || observation.length > 22))) && (
          <p className="cw-note">{observation}</p>
        )}
      <div className="cw-people">
        <div>
          <span className="cw-circle cw-yellow">
            <MapPin size={20} />
          </span>
          <div>
            <strong>{destination(r)}</strong>
            {r.locationAddress && <small>{r.locationAddress}</small>}
          </div>
        </div>
        <div>
          <span className="cw-circle cw-pink">{initials(r.solicitante)}</span>
          <div>
            <strong>{r.solicitante}</strong>
            <small>
              {compact
                ? t("Cart operator", "Operador do carrinho", "Operador del carrito")
                : t("Operator", "Operador", "Operador")}
            </small>
          </div>
        </div>
      </div>
      {compact ? (
        <section className="cw-progress">
          <h3>{t("Request history", "Histórico do pedido", "Historial del pedido")}</h3>
          <Timeline r={r} />
        </section>
      ) : (
        <Progress r={r} />
      )}
    </>
  );
}

export function OrderDetails({
  r,
  session,
  pending,
  claim,
  prepare,
  back,
  error,
}: {
  r: Reposicao;
  session: Sessao;
  pending: boolean;
  claim: () => void;
  prepare: () => void;
  back: () => void;
  error: string;
}) {
  const requested = r.status === "solicitada";
  const inTransit = r.status === "despachada";
  const allowed = canDispatch(r, session);
  const canPreviewCart =
    usandoExemploLocal &&
    demoOperation.active("operador") &&
    r.local === demoOperation.session("operador").local &&
    (inTransit || allowed);
  const operator = r.solicitante.split(" ")[0];
  return (
    <article
      aria-label={t("Request ", "Pedido ", "Pedido ") + orderNumber(r)}
      className="cw-card cw-detail"
    >
      <button className="cw-back" onClick={back}>
        <ArrowLeft size={18} /> {t("Request queue", "Fila de pedidos", "Cola de pedidos")}
      </button>
      <OrderSummary r={r} />
      <footer className="cw-actions">
        {requested ? (
          <>
            <strong>
              {t(
                "Nobody has claimed this request yet.",
                "Este pedido ainda não foi assumido.",
                "Nadie ha tomado este pedido aún.",
              )}
            </strong>
            <p>
              {t(
                "Claiming lets " + operator + " know you are preparing the request.",
                "Ao assumir, você avisa " + operator + " de que a separação começou.",
                "Al tomar el pedido, avisas a " + operator + " que comenzó la preparación.",
              )}
            </p>
          </>
        ) : inTransit ? (
          <>
            <strong>
              {r.courierName ?? t("The courier", "O entregador", "El repartidor")}{" "}
              {t("left at", "saiu às", "salió a las")} {time(r.atualizadaEm)}.
            </strong>
            <p>
              {operator}{" "}
              {t(
                "will confirm delivery in the app.",
                "vai confirmar o recebimento pelo aplicativo.",
                "confirmará la entrega en la aplicación.",
              )}
            </p>
          </>
        ) : allowed ? (
          <>
            <strong>
              {t("You claimed this request at", "Você assumiu às", "Tomaste el pedido a las")}{" "}
              {time(r.atualizadaEm)}.
            </strong>
            <p>
              {t(
                "Check the quantities and choose a courier.",
                "Confira a quantidade e defina quem vai fazer a entrega.",
                "Revisa las cantidades y elige al repartidor.",
              )}
            </p>
          </>
        ) : (
          <>
            <strong>
              {r.responsavel}{" "}
              {t("claimed this request.", "assumiu este pedido.", "tomó este pedido.")}
            </strong>
            <p>
              {t(
                "Only the person who claimed the request can dispatch it.",
                "Somente quem assumiu pode confirmar a saída.",
                "Solo quien tomó el pedido puede confirmar la salida.",
              )}
            </p>
          </>
        )}
        {error && (
          <p className="cw-error" role="alert">
            {error}
          </p>
        )}
        <div className="cw-buttons">
          {canPreviewCart ? (
            <Link
              to="/app"
              search={{ order: r.id }}
              className={inTransit ? "cw-button cw-primary" : "cw-button"}
            >
              <Smartphone size={20} />
              {t("View as cart", "Ver no carrinho", "Ver en el carrito")}
            </Link>
          ) : (
            <Dialog>
              <DialogTrigger className="cw-button">
                <History size={20} /> {t("View history", "Ver histórico", "Ver historial")}
              </DialogTrigger>
              <DialogContent className="cw-central cw-dialog">
                <DialogTitle>
                  {t("Request history", "Histórico do pedido", "Historial del pedido")}{" "}
                  {orderNumber(r)}
                </DialogTitle>
                <DialogDescription>
                  {destination(r)} · {dateTime(r.criadaEm)}
                </DialogDescription>
                <Timeline r={r} />
              </DialogContent>
            </Dialog>
          )}
          {requested && (
            <button className="cw-button cw-primary" disabled={pending} onClick={claim}>
              <UserCheck size={20} />
              {pending
                ? t("Claiming…", "Assumindo…", "Tomando pedido…")
                : t("Claim request", "Assumir pedido", "Tomar pedido")}
            </button>
          )}
          {allowed && (
            <button className="cw-button cw-primary" disabled={pending} onClick={prepare}>
              <Truck size={20} />
              {t("Prepare dispatch", "Preparar envio", "Preparar envío")}
            </button>
          )}
        </div>
      </footer>
    </article>
  );
}
