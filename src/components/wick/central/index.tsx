import { t, getLocale } from "@/lib/i18n";
import {
  CalendarDays,
  ChevronRight,
  History,
  ListFilter,
  Menu as MenuIcon,
  PanelLeft,
  RefreshCw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  ListaCarregando,
  ListaComErro,
  ListaVazia,
  mensagemDeErro,
} from "@/components/wick/estados-de-lista";
import { useAssumirReposicao, useDespacharReposicao, useReposicoes } from "@/hooks/use-reposicoes";
import type { Reposicao } from "@/lib/api";
import { ordenarFilaDaCentral } from "@/lib/reposicao/fila";
import type { Sessao } from "@/lib/sessao";

import { time, orderNumber, canDispatch } from "./presentation";
import { Receipt, Dispatch, type DeliveryInfo } from "./delivery";
import { Queue, DeliveryHistory, Metrics, Menu, type Filters } from "./queue";
import { OrderDetails } from "./order";
import { Setup } from "../setup";
import type { Page, SetupSection } from "../setup/model";
import "./central.css";

const noFilters: Filters = { stage: "", location: "", priority: "" };
const calendar = () =>
  new Intl.DateTimeFormat(getLocale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

type Screen = "queue" | "history" | "dispatch" | "detail";

export function Central({
  session,
  initialOrderId,
  initialSetup,
}: {
  session: Sessao;
  initialOrderId?: string | undefined;
  initialSetup?: SetupSection | undefined;
}) {
  const [page, setPage] = useState<Page | undefined>(
    session.canManageSetup && !initialOrderId && initialSetup
      ? { section: initialSetup }
      : undefined,
  );
  const setup = session.canManageSetup ? page : undefined;
  const query = useReposicoes();
  const claim = useAssumirReposicao();
  const dispatch = useDespacharReposicao();
  const [now, setNow] = useState(() => Date.now());
  const [screen, setScreen] = useState<Screen>(initialOrderId ? "detail" : "queue");
  const [id, setId] = useState(initialOrderId ?? "");
  const [filters, setFilters] = useState(noFilters);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef<HTMLHeadingElement>(null);
  const locked = useRef(false);
  const attempts = useRef(new Map<string, string>());
  const pending = claim.isPending || dispatch.isPending;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (session.canManageSetup && !initialOrderId && initialSetup) {
      setPage({ section: initialSetup });
    }
  }, [initialOrderId, initialSetup, session.canManageSetup]);

  const orders = ordenarFilaDaCentral(query.data ?? []);
  const activeOrders = orders.filter((r) => r.status !== "recebida" && r.status !== "cancelada");
  const delivered = orders.filter((r) => r.status === "recebida");
  const list = activeOrders.filter(
    (r) =>
      (!filters.location || filters.location === r.local) &&
      (!filters.stage || filters.stage === r.status) &&
      (!filters.priority || filters.priority === r.prioridade),
  );
  const selected = orders.find((r) => r.id === id && r.status !== "cancelada");
  const current = selected ?? list[0];
  const receipt = selected?.status === "recebida";
  const history = screen === "history" || receipt;
  const shipping = screen === "dispatch" && selected && canDispatch(selected, session);
  const detail = !!selected && !shipping && !history;
  const screenTitle = receipt
    ? t("Delivery receipt", "Comprovante de entrega", "Comprobante de entrega")
    : history
      ? t("Replenishment history", "Histórico de reposições", "Historial de reposiciones")
      : shipping
        ? t("Dispatch order", "Envio do pedido", "Envío del pedido")
        : detail && current?.status === "assumida"
          ? t("Order preparation", "Separação do pedido", "Preparación del pedido")
          : detail && current?.status === "despachada"
            ? t("Order on the way", "Pedido a caminho", "Pedido en camino")
            : t("Replenishment queue", "Fila de reposições", "Cola de reposiciones");

  function open(next: Screen, r?: Reposicao) {
    setPage(undefined);
    setId(r?.id ?? "");
    setScreen(next);
    setError("");
    setMenuOpen(false);
    requestAnimationFrame(() => {
      titleRef.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }

  function filter(patch: Partial<Filters>) {
    setFilters((previous) => ({ ...previous, ...patch }));
    setError("");
    setId("");
    setScreen("queue");
  }

  function openQueue() {
    setFilters(noFilters);
    open("queue");
  }

  async function perform(r: Reposicao, delivery?: DeliveryInfo) {
    if (locked.current) return;
    locked.current = true;
    setError("");
    const version = r.version ?? r.historico.length;
    // Keep the key on retries. Changes to the delivery start a new intent.
    const intent = JSON.stringify([session.tenantId, session.userId, r.id, version, delivery]);
    try {
      const idempotencyKey = attempts.current.get(intent) ?? crypto.randomUUID();
      attempts.current.set(intent, idempotencyKey);
      const action = delivery ? dispatch : claim;
      await action.mutateAsync({
        id: r.id,
        por: session.nome,
        version,
        idempotencyKey,
        ...delivery,
      });
      attempts.current.delete(intent);
      setFilters((previous) => ({ ...previous, stage: "" }));
      open("detail", r);
      toast.success(
        delivery
          ? t("Request ", "Pedido ", "Pedido ") +
              orderNumber(r) +
              t(" is on the way.", " a caminho.", " en camino.")
          : t("You claimed request ", "Você assumiu o pedido ", "Tomaste el pedido ") +
              orderNumber(r) +
              ".",
      );
    } catch (failure) {
      setError(mensagemDeErro(failure));
      setId(r.id);
      setFilters((previous) => ({ ...previous, stage: "" }));
    } finally {
      locked.current = false;
    }
  }

  const menu = {
    session,
    history,
    setup: setup?.section,
    openSetup: (next: SetupSection) => {
      setMenuOpen(false);
      setError("");
      setPage({ section: next });
    },
    orders: activeOrders,
    filters,
    filter,
    openQueue,
    openHistory: () => open("history"),
  };
  const refresh = () => void query.refetch();
  const openDetail = (r: Reposicao) => open("detail", r);

  return (
    <div className="cw-central cw-layout">
      <aside className="cw-menu cw-sidebar">
        <Menu {...menu} />
      </aside>
      <div className="cw-main">
        <header className="cw-header">
          <PanelLeft className="cw-desktop" size={18} />
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              className="cw-mobile"
              aria-label={t("Menu and filters", "Menu e filtros", "Menú y filtros")}
            >
              <MenuIcon size={22} />
            </SheetTrigger>
            <SheetContent side="left" className="cw-central cw-menu" aria-describedby={undefined}>
              <SheetTitle className="sr-only">
                {t("Dispatch menu", "Menu da central", "Menú de la central")}
              </SheetTitle>
              <Menu {...menu} close={() => open("queue")} />
            </SheetContent>
          </Sheet>
          <span className="cw-breadcrumb">{session.rede}</span>
          <ChevronRight size={14} />
          <strong>{t("Dispatch", "Central", "Central")}</strong>
          {!setup && (
            <>
              <span role="status" className="cw-updated" data-error={query.isError}>
                {query.isError
                  ? t("Update failed", "Sem atualização", "Sin actualizar")
                  : query.isFetching
                    ? t("Updating…", "Atualizando…", "Actualizando…")
                    : query.dataUpdatedAt
                      ? t("Updated at ", "Atualizado às ", "Actualizado a las ") +
                        time(query.dataUpdatedAt)
                      : ""}
              </span>
              <button
                type="button"
                aria-label={t("Refresh requests", "Atualizar pedidos", "Actualizar pedidos")}
                title={t("Refresh requests", "Atualizar pedidos", "Actualizar pedidos")}
                disabled={query.isFetching}
                onClick={refresh}
              >
                <RefreshCw
                  className={query.isFetching ? "motion-safe:animate-spin" : ""}
                  size={18}
                />
              </button>
            </>
          )}
        </header>

        <main>
          {setup ? (
            <Setup
              page={setup}
              session={session}
              orders={orders}
              openOrder={openDetail}
              openQueue={openQueue}
              go={(next) => {
                setError("");
                setPage(next);
              }}
            />
          ) : (
            <>
              <div className="cw-heading cw-between">
                <h1 ref={titleRef} tabIndex={-1}>
                  {screenTitle}
                </h1>
                <div className="cw-date cw-desktop">
                  <CalendarDays size={17} />
                  <span suppressHydrationWarning>{calendar().format(now)}</span>
                </div>
                {!history && !shipping && !detail && (
                  <button type="button" className="cw-mobile" onClick={() => setMenuOpen(true)}>
                    <ListFilter size={19} />
                    {t("Filters", "Filtros", "Filtros")}
                  </button>
                )}
              </div>
              {query.isPending ? (
                <ListaCarregando />
              ) : query.isError && !query.data ? (
                <ListaComErro mensagem={mensagemDeErro(query.error)} aoTentarDeNovo={refresh} />
              ) : (
                <>
                  {query.isError && (
                    <p className="cw-error" role="alert">
                      {mensagemDeErro(query.error)}{" "}
                      {t(
                        "Showing the last available update.",
                        "Exibindo a última atualização disponível.",
                        "Se muestra la última actualización disponible.",
                      )}
                    </p>
                  )}
                  {receipt ? (
                    <Receipt
                      r={selected}
                      network={session.rede}
                      queue={openQueue}
                      history={menu.openHistory}
                    />
                  ) : history ? (
                    <DeliveryHistory list={delivered} back={openQueue} open={openDetail} />
                  ) : shipping && selected ? (
                    <Dispatch
                      key={selected.id}
                      r={selected}
                      now={now}
                      back={() => openDetail(selected)}
                      send={(details) => void perform(selected, details)}
                      pending={pending}
                      error={error}
                    />
                  ) : (
                    <div data-detail={detail} className="cw-operation">
                      <Metrics
                        orders={activeOrders}
                        stage={filters.stage}
                        select={(stage) => filter({ stage })}
                      />
                      {activeOrders.length === 0 ? (
                        <ListaVazia titulo={t("All caught up", "Fila em dia", "Cola al día")}>
                          <p>
                            {t(
                              "New cart requests appear here.",
                              "Os novos pedidos dos carrinhos aparecem aqui.",
                              "Los nuevos pedidos de los carritos aparecen aquí.",
                            )}
                          </p>
                          <button
                            type="button"
                            className="cw-button mx-auto mt-5"
                            onClick={menu.openHistory}
                          >
                            <History size={20} />
                            {t("View history", "Ver histórico", "Ver historial")}
                          </button>
                        </ListaVazia>
                      ) : (
                        <div className="cw-columns">
                          <Queue
                            list={list}
                            selected={current?.id}
                            select={openDetail}
                            filters={filters}
                            filter={filter}
                            clearFilters={openQueue}
                            now={now}
                          />
                          {current ? (
                            <OrderDetails
                              r={current}
                              session={session}
                              pending={pending}
                              claim={() => void perform(current)}
                              prepare={() => open("dispatch", current)}
                              back={() => open("queue")}
                              error={error}
                            />
                          ) : (
                            <div className="cw-card cw-desktop cw-empty">
                              <ListFilter size={32} />
                              {t(
                                "No request selected",
                                "Nenhum pedido selecionado",
                                "Ningún pedido seleccionado",
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
