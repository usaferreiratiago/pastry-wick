import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  ClipboardCheck,
  Home,
  Monitor,
  PackageOpen,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useCancelarReposicao, useConfirmarRecebimento } from "@/hooks/use-reposicoes";
import { ErroDeApi, usandoExemploLocal, type Reposicao } from "@/lib/api";
import { t, localTime } from "@/lib/i18n";
import { supplyImage, packaging, quantityLabel } from "@/lib/reposicao/presentation";
import type { Sessao } from "@/lib/sessao";

import { RequestHeader } from "../request-review";
import { Receipt } from "./receipt";
import { Timeline } from "./timeline";
import "./tracking.css";
import { Language } from "../language";

interface TrackingProps {
  order: Reposicao;
  session: Sessao;
  onBack: () => void;
}

function Supplies({ order }: { order: Reposicao }) {
  return (
    <ul
      className="space-y-3"
      aria-label={t("Requested supplies", "Insumos do pedido", "Insumos solicitados")}
    >
      {order.itens.map((item) => (
        <li
          key={item.insumoId}
          className="flex items-center gap-4 rounded-4xl bg-primary p-4 text-white"
        >
          <img
            src={supplyImage(item.nome)}
            alt=""
            className="size-20.5 shrink-0 rounded-2xl bg-primary-foreground object-contain"
          />
          <div>
            <h3 className="text-xl leading-tight">{quantityLabel(item)}</h3>
            <p className="mt-2.5 text-[15px]">{packaging(item.unidadeMedida)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function DemoLink({ order }: { order: Reposicao }) {
  if (!usandoExemploLocal) return null;
  const label =
    order.status === "solicitada"
      ? t("Open central queue", "Abrir fila da central", "Abrir cola central")
      : order.status === "recebida"
        ? t("View in dashboard", "Ver na central", "Ver en la central")
        : t("Back to dashboard", "Voltar à central", "Volver a la central");
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[11px] font-bold tracking-[.09em] text-(--tracking-caption) uppercase">
        {t("Demo", "Protótipo", "Prototipo")}
      </span>
      <Link
        to="/painel"
        search={{ order: order.id }}
        className="flex min-h-12.5 w-[73%] items-center justify-center gap-2 rounded-[15px] bg-[oklch(0.941_0.033_42)] px-2 py-3 text-center text-sm font-bold text-primary"
      >
        <Monitor size={17} aria-hidden="true" className="shrink-0" />
        {label}
        <ArrowUpRight size={15} aria-hidden="true" className="shrink-0" />
      </Link>
    </div>
  );
}

function CancelRequest({ pending, onCancel }: { pending: boolean; onCancel: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          disabled={pending}
          type="button"
          className="mx-auto mt-7 flex items-center gap-2.5 text-[15px] font-semibold text-(--tracking-red)"
        >
          <X size={17} aria-hidden="true" />
          {t("Cancel request", "Cancelar pedido", "Cancelar solicitud")}
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-40px)] max-w-sm rounded-4xl">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("Cancel this request?", "Cancelar este pedido?", "¿Cancelar esta solicitud?")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              "The central team will no longer prepare these supplies.",
              "A central não vai mais separar estes insumos.",
              "El equipo central ya no preparará estos insumos.",
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11">
            {t("Keep request", "Manter pedido", "Mantener solicitud")}
          </AlertDialogCancel>
          <AlertDialogAction className="min-h-11" onClick={onCancel} disabled={pending}>
            {t("Yes, cancel", "Sim, cancelar", "Sí, cancelar")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function errorMessage(error: unknown) {
  if (error instanceof ErroDeApi) {
    if (error.kind === "conflict")
      return t(
        "This request changed. Check the latest status.",
        "O pedido mudou. Confira o andamento atualizado.",
        "La solicitud cambió. Consulta el estado actualizado.",
      );
    if (error.kind === "unauthorized")
      return t(
        "Sign in again to continue.",
        "Entre novamente para continuar.",
        "Vuelve a iniciar sesión para continuar.",
      );
    if (error.kind === "forbidden" || error.kind === "notFound")
      return t(
        "This request is no longer available for your cart.",
        "Este pedido não está mais disponível para o seu carrinho.",
        "Esta solicitud ya no está disponible para tu carrito.",
      );
  }
  return t(
    "We couldn’t verify this update. Check your connection and try again.",
    "Não foi possível verificar a atualização. Confira a conexão e tente de novo.",
    "No pudimos verificar la actualización. Revisa tu conexión y vuelve a intentarlo.",
  );
}

export function Tracking({ order, session, onBack }: TrackingProps) {
  const labels = {
    solicitada: t("Request sent", "Pedido enviado", "Solicitud enviada"),
    assumida: t("Being prepared", "Em separação", "En preparación"),
    despachada: t("On the way", "A caminho", "En camino"),
    recebida: t("Delivery", "Recebimento", "Recepción"),
    cancelada: t("Request canceled", "Pedido cancelado", "Solicitud cancelada"),
  };
  const receive = useConfirmarRecebimento();
  const cancel = useCancelarReposicao();
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const attempt = useRef<{ action: string; key: string } | null>(null);
  const inFlight = useRef(false);
  const pending = receive.isPending || cancel.isPending;

  useEffect(() => {
    if (checkingId && (checkingId !== order.id || order.status !== "despachada")) {
      setCheckingId(null);
    }
  }, [checkingId, order.id, order.status]);

  const checking = checkingId === order.id && order.status === "despachada";
  const canCancel = order.status === "solicitada";
  const version = order.version ?? order.historico.length;
  const title = t("Request ", "Pedido ", "Solicitud ") + order.codigo.replace(/^REP-/, "#");
  const location = order.local.replace(/^(Carrinho|Cart|Carrito)\s+/i, "");

  async function submit(action: "cancel" | "receive") {
    if (inFlight.current || pending || (action === "cancel" ? !canCancel : !checking)) return;
    const identity = [order.id, version, action, session.tenantId, session.userId].join("/");
    if (attempt.current?.action !== identity) {
      attempt.current = { action: identity, key: crypto.randomUUID() };
    }
    inFlight.current = true;
    const mutation = action === "cancel" ? cancel : receive;
    try {
      await mutation.mutateAsync({
        id: order.id,
        version,
        por: session.nome,
        idempotencyKey: attempt.current.key,
      });
    } catch {
      // The mutation exposes the error below. Keep this key for an explicit retry.
    } finally {
      inFlight.current = false;
    }
  }

  // A live update can complete the order while the operator is reviewing delivery.
  const receipt =
    order.status === "recebida" ? order : receive.data?.id === order.id ? receive.data : undefined;
  if (receipt)
    return (
      <Receipt order={receipt} onBack={onBack}>
        <DemoLink order={receipt} />
      </Receipt>
    );

  const canceled = order.status === "cancelada" || cancel.data?.id === order.id;
  const error = checking ? receive.error : canCancel ? cancel.error : null;
  const alert = error && (
    <p role="alert" className="my-4 text-sm font-semibold text-destructive">
      {errorMessage(error)}
    </p>
  );

  if (checking) {
    return (
      <section className="wick-tracking">
        <RequestHeader
          key="check"
          title={title}
          onBack={() => setCheckingId(null)}
          disabled={pending}
        />
        <h2 className="mt-12 text-[28px] leading-tight">
          {t("Did everything arrive in good condition?", "Chegou tudo certo?", "¿Llegó todo bien?")}
        </h2>
        <p className="mt-4 mb-9 text-(--tracking-caption)">
          {t(
            "Check the delivery before confirming.",
            "Confira a entrega antes de confirmar.",
            "Revisa la entrega antes de confirmar.",
          )}
        </p>
        <Supplies order={order} />
        <dl className="tracking-card tracking-summary mt-6">
          <div>
            <dt>{t("Cart", "Carrinho", "Carrito")}</dt>
            <dd>{location}</dd>
          </div>
          <div>
            <dt>{t("Handled by", "Responsável", "Responsable")}</dt>
            <dd>{order.responsavel ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("Courier", "Entregador", "Repartidor")}</dt>
            <dd>{order.courierName ?? "—"}</dd>
          </div>
        </dl>
        <p className="tracking-notice mt-5">
          <CircleAlert aria-hidden="true" size={20} />
          {t(
            "If anything is wrong, contact the central team before confirming.",
            "Se houver algum problema, avise a central antes de confirmar.",
            "Si hay algún problema, avisa al equipo central antes de confirmar.",
          )}
        </p>
        {alert}
        <footer className="mt-auto pt-8">
          <button
            type="button"
            className="tracking-primary"
            disabled={pending}
            onClick={() => void submit("receive")}
          >
            <Check size={20} aria-hidden="true" />
            {pending
              ? t("Confirming…", "Confirmando…", "Confirmando…")
              : t("Confirm receipt", "Confirmar recebimento", "Confirmar recepción")}
          </button>
        </footer>
      </section>
    );
  }

  return (
    <section className="wick-tracking">
      <RequestHeader key="progress" title={title} onBack={onBack} disabled={pending} />
      <h2 aria-live="polite" className="mt-6 text-[28px] leading-tight">
        {canceled ? labels.cancelada : labels[order.status]}
      </h2>
      <Language />
      <p className="mt-3 mb-5.25 text-[15px] text-(--tracking-caption)">
        {location}
        <span className="mx-3.5">/</span>
        {t("Requested at ", "Solicitado às ", "Solicitado a las ")}
        <time dateTime={order.criadaEm}>{localTime(order.criadaEm)}</time>
      </p>
      <Supplies order={order} />
      {canceled ? (
        <footer className="mt-auto pt-8">
          <button type="button" className="tracking-primary" onClick={onBack}>
            <Home size={20} aria-hidden="true" />
            {t("Back to home", "Voltar ao início", "Volver al inicio")}
          </button>
        </footer>
      ) : (
        <>
          <Timeline order={order} labels={labels} />
          {canCancel && <CancelRequest pending={pending} onCancel={() => void submit("cancel")} />}
          {alert}
          {order.status === "assumida" && (
            <p className="tracking-notice mt-5.5">
              <PackageOpen size={20} aria-hidden="true" />
              {t(
                "The central team is preparing your request. You can track dispatch here.",
                "A central está separando seu pedido. Você pode acompanhar a saída por aqui.",
                "El equipo central prepara tu solicitud. Aquí podrás seguir el envío.",
              )}
            </p>
          )}
          {order.status === "despachada" && (
            <p className="tracking-notice mt-6.5">
              <ClipboardCheck size={20} aria-hidden="true" />
              {t(
                "Check the quantity and condition of the supplies when they arrive.",
                "Confira a quantidade e o estado do insumo quando a entrega chegar.",
                "Comprueba la cantidad y el estado de los insumos cuando lleguen.",
              )}
            </p>
          )}
          <footer className="mt-auto space-y-5 pt-8">
            {order.status === "despachada" && (
              <button
                type="button"
                className="tracking-primary"
                onClick={() => setCheckingId(order.id)}
              >
                <PackageOpen size={20} aria-hidden="true" />
                {t("Check delivery", "Conferir entrega", "Revisar entrega")}
              </button>
            )}
            <DemoLink order={order} />
          </footer>
        </>
      )}
    </section>
  );
}
