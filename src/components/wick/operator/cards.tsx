import { shortDate } from "./date";
import { ArrowRight, ChevronRight, PackageCheck, Plus } from "lucide-react";
import { useInsumos } from "@/hooks/use-reposicoes";
import type { Reposicao } from "@/lib/api";
import { t } from "@/lib/i18n";
import { supplyImage, quantityLabel, packaging, supplyName } from "@/lib/reposicao/presentation";
import { ROTULO_STATUS } from "@/lib/reposicao/regras";
import type { Sessao } from "@/lib/sessao";

type Start = (itemId?: string) => void;

export function CartCard({
  session,
  start,
  active,
  select,
}: {
  session: Sessao;
  start: Start;
  active?: Reposicao | undefined;
  select: (id: string) => void;
}) {
  return (
    <div className="relative flex min-h-57.5 flex-col items-start justify-between gap-6 overflow-hidden rounded-[22px] bg-primary px-4.5 py-5.5 text-white sm:min-h-64 sm:p-6">
      <div className="relative z-10 w-[60%]">
        <p className="text-xs font-extrabold tracking-[.12em] text-secondary uppercase">
          {session.rede}
        </p>
        <h1 className="mt-4 text-[clamp(1.35rem,6.9vw,1.85rem)] leading-tight font-extrabold tracking-tight">
          {session.local.replace(/^(Carrinho|Cart|Carrito)\s+/i, "")}
        </h1>
        {session.endereco && <p className="mt-2 text-sm">{session.endereco}</p>}
      </div>
      <img className="absolute right-2 bottom-5 w-[44%] max-w-52.5" src="/wick/cart.svg" alt="" />
      <button
        type="button"
        onClick={() => (active ? select(active.id) : start())}
        className="relative z-10 flex min-h-14 max-w-[55%] items-center justify-center gap-2 rounded-2xl bg-secondary px-3 py-2 text-[15px] leading-tight font-extrabold text-foreground hover:brightness-105 sm:px-5 sm:text-base"
      >
        {active
          ? t("View order", "Ver pedido", "Ver pedido")
          : t("Order supplies", "Pedir insumo", "Pedir insumos")}
        <ArrowRight size={19} className="shrink-0" />
      </button>
    </div>
  );
}

export function QuickOrder({ start }: { start: Start }) {
  const supplies = useInsumos();
  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[21px] font-bold">
          {t("Quick order", "Reposição rápida", "Pedido rápido")}
        </h2>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary"
          onClick={() => start()}
        >
          {t("See all", "Ver todos", "Ver todos")} <ChevronRight size={16} />
        </button>
      </div>
      {supplies.isError ? (
        <button
          type="button"
          className="min-h-11 font-bold text-primary"
          onClick={() => void supplies.refetch()}
        >
          {t("Retry loading supplies", "Carregar insumos novamente", "Volver a cargar insumos")}
        </button>
      ) : supplies.isPending ? (
        <div className="h-36 animate-pulse rounded-2xl bg-white" role="status" />
      ) : !supplies.data.length ? (
        <p>
          {t("No supplies available.", "Nenhum insumo disponível.", "No hay insumos disponibles.")}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {supplies.data.slice(0, 2).map((item) => (
            <button
              type="button"
              className="relative flex flex-col items-start gap-1 rounded-[18px] border bg-white px-3.5 pt-2.5 pb-4 text-left hover:border-primary"
              key={item.id}
              onClick={() => start(item.id)}
            >
              <img
                className="mb-1 h-17 w-[55%] max-w-18 object-contain"
                src={supplyImage(item.nome)}
                alt=""
              />
              <span className="absolute top-4 right-3.5 rounded-full bg-rose-50 p-2 text-primary">
                <Plus size={20} />
              </span>
              <strong className="text-[17px] leading-tight">{supplyName(item.nome)}</strong>
              <span className="text-sm text-muted-foreground">{packaging(item.unidadeMedida)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function OrderCard({
  order,
  select,
  previous = false,
}: {
  order: Reposicao;
  select: (id: string) => void;
  previous?: boolean;
}) {
  const item = order.itens[0];
  const summary = item
    ? quantityLabel(item) + (order.itens.length > 1 ? " +" + (order.itens.length - 1) : "")
    : "";
  const received = order.status === "recebida";
  return (
    <button
      type="button"
      onClick={() => select(order.id)}
      className="block w-full rounded-[19px] border bg-white p-4 text-left hover:border-primary"
    >
      {!previous && (
        <span className="mb-4 flex items-center justify-between gap-2">
          <strong>
            {t("Order", "Pedido", "Pedido")} #{order.codigo.replace(/^REP-/, "")}
          </strong>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${received ? "bg-emerald-50 text-emerald-800" : "bg-amber-100 text-amber-900"}`}
          >
            {ROTULO_STATUS[order.status]}
          </span>
        </span>
      )}
      <span className="flex items-center gap-3">
        {previous ? (
          <span className="shrink-0 rounded-full bg-emerald-50 p-3 text-emerald-700">
            <PackageCheck size={21} />
          </span>
        ) : (
          item && (
            <img
              className="size-15.5 shrink-0 object-contain"
              src={supplyImage(item.nome)}
              alt=""
            />
          )
        )}
        <span className="grow">
          <strong className="block">
            {previous ? t("Last delivery", "Entrega anterior", "Última entrega") : summary}
          </strong>
          <span className="mt-1 block text-sm text-muted-foreground">
            {shortDate(order.atualizadaEm)}
            {previous && " · " + summary}
          </span>
        </span>
        <ChevronRight className="shrink-0 text-muted-foreground" size={18} />
      </span>
    </button>
  );
}
