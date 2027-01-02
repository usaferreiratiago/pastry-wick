import { Home } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import type { Reposicao } from "@/lib/api";
import { localTime, t } from "@/lib/i18n";
import { duration, cartName, quantityLabel } from "@/lib/reposicao/presentation";

import { WickLogo } from "../logo";
import { Language } from "../language";
import { RequestHeader } from "../request-review";

type ReceiptProps = {
  order: Reposicao;
  onBack: () => void;
  onCloseCheck?: (() => void) | undefined;
  pending?: boolean | undefined;
  children?: ReactNode;
};

export function Receipt({ order, onBack, onCloseCheck, pending = false, children }: ReceiptProps) {
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);

  const received = order.historico.find((event) => event.status === "recebida");
  const at = received?.em ?? order.atualizadaEm;
  const handleBack = onCloseCheck ?? onBack;
  const code = order.codigo.replace(/^REP-/, "#");
  const formattedCart = cartName(order.local).replace(" · ", "   /   ");

  return (
    <section className="wick-tracking">
      <RequestHeader
        key="check"
        title={t("Receipt", "Comprovante", "Comprobante")}
        onBack={handleBack}
        disabled={pending}
      />
      <header className="flex min-h-11 items-center justify-between">
        <WickLogo className="w-27.5" />
        <span className="rounded-full bg-(--tracking-light-green) px-3 py-1.5 text-xs font-bold text-(--tracking-success)">
          {t("Received", "Recebido", "Recibido")}
        </span>
      </header>
      <Language />
      <div className="mt-7.25 grid min-h-57.75 grid-cols-[minmax(0,1fr)_48%] gap-1 rounded-4xl bg-primary py-5 pr-2 pl-4.5 text-white">
        <div>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-[.08em] text-secondary">
            {t("Request", "Pedido", "Solicitud")} {code}
          </p>
          <h1 ref={title} tabIndex={-1} className="mt-5 text-[28px] leading-tight outline-none">
            {t("All set!", "Tudo certo!", "¡Todo listo!")}
          </h1>
          <p className="mt-5 text-base leading-[1.45]">
            {t(
              "The central team got your confirmation.",
              "A central recebeu sua confirmação.",
              "El equipo central recibió tu confirmación.",
            )}
          </p>
        </div>
        <img className="w-full self-end" src="/wick/box.svg" alt="" />
      </div>
      <section className="tracking-card tracking-receipt mt-5.5 px-4 pt-5">
        <p className="text-[11px] font-bold tracking-[.08em] text-(--tracking-red) uppercase">
          {formattedCart}
        </p>
        <ul className="mt-3 mb-4.25 space-y-2">
          {order.itens.map((item) => (
            <li key={item.insumoId} className="text-[22px] leading-tight font-bold">
              {quantityLabel(item)}
            </li>
          ))}
        </ul>
        <dl className="tracking-summary">
          <div>
            <dt>{t("Received by", "Recebido por", "Recibido por")}</dt>
            <dd>{received?.por ?? order.responsavel ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("Time", "Horário", "Hora")}</dt>
            <dd>
              <time dateTime={at}>{localTime(at)}</time>
            </dd>
          </div>
          <div>
            <dt>{t("Total time", "Tempo total", "Tiempo total")}</dt>
            <dd>{duration(order.criadaEm, at)}</dd>
          </div>
        </dl>
      </section>
      <footer className="mt-auto space-y-8 pt-8">
        {children}
        <button type="button" className="tracking-primary" onClick={onBack}>
          <Home size={20} aria-hidden="true" />
          {t("Back to home", "Voltar ao início", "Volver al inicio")}
        </button>
      </footer>
    </section>
  );
}
