import { useMemo, useState } from "react";
import { t } from "@/lib/i18n";
import {
  ArrowRight,
  Settings2,
  Boxes,
  Store,
  Users,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileSearch,
  History,
  Inbox,
  ListFilter,
  MessageSquare,
  Package,
  PackageOpen,
  Search,
  ShieldAlert,
  Sparkles,
  Truck,
  X,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SessionControls } from "@/components/wick/access";
import { ListaVazia } from "@/components/wick/estados-de-lista";
import type { Reposicao } from "@/lib/api";
import type { Sessao } from "@/lib/sessao";

import {
  dateTime,
  elapsed,
  shortName,
  time,
  initials,
  orderNumber,
  cartLabel,
  summary,
} from "./presentation";
import { roleCapabilities, sectionName, type AccessRole, type SetupSection } from "../setup/model";
import { StatusBadge } from "./order";

const counters = () =>
  [
    ["", t("Open requests", "Pedidos em aberto", "Pedidos abiertos"), Inbox, "cw-pink"],
    [
      "solicitada",
      t("Awaiting a reply", "Aguardam resposta", "Sin respuesta"),
      Clock3,
      "cw-yellow",
    ],
    ["assumida", t("Being prepared", "Em separação", "En preparación"), PackageOpen, "cw-pink"],
    ["despachada", t("On the way", "A caminho", "En camino"), Truck, "cw-blue"],
  ] as const;

export type Filters = {
  stage: ReturnType<typeof counters>[number][0];
  location: string;
  priority: string;
};

export type ExtendedSetupSection = SetupSection | "criminal-records" | "cart-regulations";

function stripAccents(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function normalizeSearch(value: string) {
  return stripAccents(value)
    .replace(/#+/g, " ")
    .replace(/[.,/\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactAlnum(value: string) {
  return stripAccents(value).replace(/[^a-z0-9]/g, "");
}

function digitsOnly(value: string) {
  return value.replace(/\D+/g, "");
}

function matchesOrder(order: Reposicao, query: string) {
  const normalizedQuery = normalizeSearch(query);
  if (!normalizedQuery) return true;

  const receivedBy = order.historico.find((e) => e.status === "recebida")?.por ?? "";
  const rawValues = [
    order.id,
    orderNumber(order),
    order.solicitante,
    receivedBy,
    order.local,
    shortName(order.local),
    cartLabel(order),
    summary(order),
  ].filter((v): v is string => Boolean(v));

  const compactQuery = compactAlnum(query);
  const queryDigits = digitsOnly(query);

  if (compactQuery && rawValues.some((v) => compactAlnum(v).includes(compactQuery))) {
    return true;
  }

  if (queryDigits.length >= 2 && rawValues.some((v) => digitsOnly(v).includes(queryDigits))) {
    return true;
  }

  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const joinedText = rawValues.map((v) => normalizeSearch(v)).join(" ");
  const joinedCompact = compactAlnum(joinedText);

  return tokens.every((token) => {
    const tokenCompact = compactAlnum(token);
    const tokenDigits = digitsOnly(token);
    return (
      joinedText.includes(token) ||
      (tokenCompact.length > 0 && joinedCompact.includes(tokenCompact)) ||
      (tokenDigits.length > 0 && rawValues.some((v) => digitsOnly(v).includes(tokenDigits)))
    );
  });
}

function SearchBar({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="mb-4">
      <div className="relative flex items-center">
        <Search size={18} className="pointer-events-none absolute left-3 text-muted-foreground" />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.currentTarget.value)}
          placeholder={t(
            "Search by person name, code or cart name",
            "Buscar por nome da pessoa, código ou nome do carrinho",
            "Buscar por nombre de la persona, código o nombre del carrito",
          )}
          aria-label={t("Search orders", "Buscar pedidos", "Buscar pedidos")}
          className="w-full rounded-lg border bg-background py-2.5 pr-10 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
            className="absolute right-3 text-muted-foreground hover:text-foreground"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export function Menu({
  session,
  history,
  openSetup,
  setup,
  orders,
  filters,
  filter,
  openQueue,
  openHistory,
  close,
}: {
  session: Sessao;
  history: boolean;
  setup: ExtendedSetupSection | undefined;
  openSetup: (section: SetupSection) => void;
  orders: Reposicao[];
  filters: Filters;
  filter: (v: Partial<Filters>) => void;
  openQueue: () => void;
  openHistory: () => void;
  close?: () => void;
}) {
  const actorRole: AccessRole =
    (session as unknown as { role?: AccessRole }).role ?? "administrator";
  const caps = roleCapabilities(actorRole);
  const canCriminalRecords =
    actorRole === "administrator" || actorRole === "manager" || Boolean(caps.audit);

  const locations = useMemo(
    () =>
      [
        ...new Set(
          orders
            .map((r) => r.local)
            .concat(filters.location)
            .filter(Boolean),
        ),
      ].sort(),
    [orders, filters.location],
  );

  return (
    <>
      <img className="cw-logo" alt="Wick" src="/wick/logo-inverse.svg" width="148" height="40" />
      <div className="cw-network">
        <span>{initials(session.rede)}</span>
        <div>
          <strong>{session.rede}</strong>
          <small>{t("Dispatch", "Central", "Central")}</small>
        </div>
        {session.canManageSetup && (
          <button
            type="button"
            className="cw-open-setup"
            onClick={() => openSetup("overview")}
            aria-current={setup === "overview" ? "page" : undefined}
            aria-label={sectionName("overview")}
            title={sectionName("overview")}
          >
            <Settings2 size={17} />
          </button>
        )}
      </div>
      <nav aria-label={t("Operations", "Operação", "Operación")}>
        <h2>{t("Operations", "Operação", "Operación")}</h2>
        <button
          type="button"
          aria-current={!setup && !history ? "page" : undefined}
          onClick={openQueue}
        >
          <PackageOpen size={20} />
          {t("Replenishments", "Reposições", "Reposiciones")}
        </button>
        <button
          type="button"
          aria-current={!setup && history ? "page" : undefined}
          onClick={openHistory}
        >
          <History size={20} />
          {t("History", "Histórico", "Historial")}
        </button>
        {caps.chat && (
          <button
            type="button"
            aria-current={setup === "chat" ? "page" : undefined}
            onClick={() => openSetup("chat")}
          >
            <MessageSquare size={20} />
            {sectionName("chat")}
          </button>
        )}
      </nav>
      {session.canManageSetup && (
        <nav aria-label={t("Management", "Cadastros", "Administración")} className="cw-management">
          <h2>{t("Management", "Cadastros", "Administración")}</h2>
          {(
            [
              ["carts", Store],
              ["supplies", Boxes],
              ["team", Users],
              ["supplier-members", Truck],
            ] as const
          ).map(([name, Icon]) => (
            <button
              type="button"
              key={name}
              aria-current={setup === name ? "page" : undefined}
              onClick={() => openSetup(name)}
            >
              <Icon size={20} />
              {sectionName(name)}
            </button>
          ))}
          <button
            type="button"
            aria-current={setup === "cart-regulations" ? "page" : undefined}
            onClick={() => openSetup("cart-regulations" as SetupSection)}
          >
            <Sparkles size={20} />
            {t("Cart compliance", "Regularização (MCP)", "Regularización (MCP)")}
          </button>
          {canCriminalRecords && (
            <button
              type="button"
              aria-current={setup === "criminal-records" ? "page" : undefined}
              onClick={() => openSetup("criminal-records" as SetupSection)}
            >
              <FileSearch size={20} />
              {t("Criminal records", "Antecedentes / BNMP", "Antecedentes / BNMP")}
            </button>
          )}
          {caps.audit && (
            <button
              type="button"
              aria-current={setup === "audit" ? "page" : undefined}
              onClick={() => openSetup("audit")}
            >
              <ShieldAlert size={20} />
              {sectionName("audit")}
            </button>
          )}
        </nav>
      )}
      {!setup && !history && (
        <div className="cw-filters">
          <h2>{t("Queue filters", "Filtros da fila", "Filtros de la cola")}</h2>
          <label>
            {t("Cart", "Carrinho", "Carrito")}
            <select value={filters.location} onChange={(e) => filter({ location: e.target.value })}>
              <option value="">{t("All carts", "Todos os carrinhos", "Todos los carritos")}</option>
              {locations.map((location) => (
                <option key={location} value={location}>
                  {shortName(location)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Priority", "Prioridade", "Prioridad")}
            <select value={filters.priority} onChange={(e) => filter({ priority: e.target.value })}>
              <option value="">
                {t("All priorities", "Todas as prioridades", "Todas las prioridades")}
              </option>
              <option value="urgente">{t("Urgent", "Urgente", "Urgente")}</option>
              <option value="normal">{t("Normal", "Normal", "Normal")}</option>
            </select>
          </label>
          {close && (
            <button type="button" className="cw-button" onClick={close}>
              {t("View queue", "Ver fila", "Ver cola")}
              <ArrowRight size={18} />
            </button>
          )}
        </div>
      )}
      <Dialog>
        <DialogTrigger className="cw-help">
          <CircleHelp size={19} /> {t("How to use Wick", "Como usar a Wick", "Cómo usar Wick")}
        </DialogTrigger>
        <DialogContent className="cw-central cw-dialog">
          <DialogTitle>
            {t("How to fulfill a request", "Como atender um pedido", "Cómo atender un pedido")}
          </DialogTitle>
          <DialogDescription>
            {t(
              "From the cart’s request to the delivery receipt.",
              "Do pedido do carrinho ao comprovante de entrega.",
              "Del pedido del carrito al comprobante de entrega.",
            )}
          </DialogDescription>
          <ol className="ml-5 list-decimal space-y-4 text-sm leading-6">
            <li>
              {t(
                "Choose a request and check the items, quantities, and cart address.",
                "Escolha um pedido e confira os itens, as quantidades e o endereço do carrinho.",
                "Elige un pedido y revisa los artículos, las cantidades y la dirección del carrito.",
              )}
            </li>
            <li>
              {t(
                "Claim the request. Only the person who claims it can dispatch it.",
                "Assuma o pedido. Só quem assumiu pode despachar a entrega.",
                "Toma el pedido. Solo quien lo tomó puede confirmar la salida.",
              )}
            </li>
            <li>
              {t(
                "Enter the courier and estimated arrival time, then review and confirm dispatch.",
                "Informe o entregador e a previsão de chegada. Revise e confirme a saída.",
                "Ingresa el nombre del repartidor y la hora estimada de llegada. Revisa y confirma la salida.",
              )}
            </li>
            <li>
              {t(
                "Once the cart confirms delivery, find the receipt in History.",
                "Quando o carrinho confirmar o recebimento, abra o comprovante no Histórico.",
                "Cuando el carrito confirme la entrega, abre el comprobante en el historial.",
              )}
            </li>
          </ol>
        </DialogContent>
      </Dialog>
      <div className="cw-account">
        <span className="cw-circle cw-yellow">{initials(session.nome)}</span>
        <div>
          <strong>{session.nome}</strong>
          <SessionControls />
        </div>
      </div>
    </>
  );
}

export function Metrics({
  orders,
  stage,
  select,
}: {
  orders: Reposicao[];
  stage: Filters["stage"];
  select: (stage: Filters["stage"]) => void;
}) {
  return (
    <nav
      className="cw-metrics"
      aria-label={t("Filter by stage", "Filtrar por etapa", "Filtrar por etapa")}
    >
      {counters().map(([status, name, Icon, color]) => (
        <button
          type="button"
          key={status}
          className="cw-card"
          aria-pressed={stage === status}
          data-filtered={!!status && stage === status}
          onClick={() => select(stage === status ? "" : status)}
        >
          <span>{name}</span>
          <strong>
            {status ? orders.filter((r) => r.status === status).length : orders.length}
          </strong>
          <span className={"cw-circle " + color}>
            <Icon size={22} />
          </span>
        </button>
      ))}
    </nav>
  );
}

export function Queue({
  list,
  selected,
  select,
  filters,
  filter,
  clearFilters,
  now,
}: {
  list: Reposicao[];
  selected: string | undefined;
  select: (r: Reposicao) => void;
  filters: Filters;
  filter: (v: Partial<Filters>) => void;
  clearFilters: () => void;
  now: number;
}) {
  const [search, setSearch] = useState("");
  const filteredList = useMemo(() => list.filter((r) => matchesOrder(r, search)), [list, search]);
  const filtered = !!(filters.location || filters.stage || filters.priority || search.trim());

  return (
    <section className="cw-card cw-queue">
      <header className="cw-between">
        <h2>
          {filters.priority === "urgente"
            ? t("Urgent requests", "Pedidos urgentes", "Pedidos urgentes")
            : t("Request queue", "Fila de pedidos", "Cola de pedidos")}
        </h2>
        {filtered ? (
          <button
            type="button"
            className="cw-active-filter"
            onClick={() => {
              setSearch("");
              clearFilters();
            }}
          >
            <X size={17} />
            {t("Clear filters", "Limpar filtros", "Quitar filtros")}
          </button>
        ) : (
          <button type="button" onClick={() => filter({ priority: "urgente" })}>
            <ListFilter size={18} />
            {t("Urgent only", "Só urgentes", "Solo urgentes")}
          </button>
        )}
      </header>
      <SearchBar value={search} onChange={setSearch} />
      {!filteredList.length && (
        <ListaVazia
          titulo={t(
            "No matching requests.",
            "Nenhum pedido com esses filtros.",
            "No hay pedidos con estos filtros.",
          )}
        >
          {t(
            "Clear filters to see the entire queue.",
            "Limpe os filtros para ver a fila completa.",
            "Quita los filtros para ver toda la cola.",
          )}
        </ListaVazia>
      )}
      <ul>
        {filteredList.map((r) => (
          <li key={r.id}>
            <button type="button" aria-pressed={selected === r.id} onClick={() => select(r)}>
              <span className="cw-line">
                <strong>{orderNumber(r)}</strong>
                <time dateTime={r.criadaEm} title={dateTime(r.criadaEm)}>
                  {time(r.criadaEm)} · {elapsed(r.criadaEm, now)}
                </time>
                <StatusBadge status={r.status} />
              </span>
              <strong>{cartLabel(r)}</strong>
              <span className="cw-line">
                <Package size={17} />
                <span>{summary(r)}</span>
                {r.prioridade === "urgente" ? (
                  <b>{t("Urgent", "Urgente", "Urgente")}</b>
                ) : (
                  <ChevronRight size={18} />
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DeliveryHistory({
  list,
  back,
  open,
}: {
  list: Reposicao[];
  back: () => void;
  open: (r: Reposicao) => void;
}) {
  const [search, setSearch] = useState("");
  const filteredList = useMemo(() => list.filter((r) => matchesOrder(r, search)), [list, search]);

  return (
    <section className="cw-card cw-history">
      <header className="cw-between">
        <div>
          <h2>{t("Received orders", "Pedidos recebidos", "Pedidos recibidos")}</h2>
          <p>
            {t(
              "Confirmed by the carts",
              "Confirmações dos carrinhos",
              "Confirmaciones de los carritos",
            )}
          </p>
        </div>
        <button type="button" className="cw-button" onClick={back}>
          <Inbox size={20} />
          {t("Back to queue", "Voltar à fila", "Volver a la cola")}
        </button>
      </header>
      <SearchBar value={search} onChange={setSearch} />
      {!filteredList.length ? (
        <ListaVazia
          titulo={
            search.trim()
              ? t(
                  "No matching deliveries.",
                  "Nenhuma entrega encontrada.",
                  "No se encontraron entregas.",
                )
              : t(
                  "No confirmed deliveries yet.",
                  "Nenhuma entrega confirmada.",
                  "Aún no hay entregas confirmadas.",
                )
          }
        >
          {search.trim()
            ? t(
                "Clear the search to see all receipts.",
                "Limpe a busca para ver todos os comprovantes.",
                "Limpia la búsqueda para ver todos los comprobantes.",
              )
            : t(
                "Receipts appear here when the carts confirm delivery.",
                "Os comprovantes aparecem aqui quando os carrinhos confirmam o recebimento.",
                "Los comprobantes aparecen aquí cuando los carritos confirman la entrega.",
              )}
        </ListaVazia>
      ) : (
        <>
          <div className="cw-table-head" aria-hidden="true">
            <span>{t("Request", "Pedido", "Pedido")}</span>
            <span>{t("Cart", "Carrinho", "Carrito")}</span>
            <span>{t("Item", "Item", "Artículo")}</span>
            <span>{t("Operator", "Operador", "Operador")}</span>
            <span>{t("Received", "Recebimento", "Recepción")}</span>
            <span>{t("Status", "Estado", "Estado")}</span>
          </div>
          <ol>
            {filteredList.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => open(r)}>
                  <strong>{orderNumber(r)}</strong>
                  <strong>{cartLabel(r)}</strong>
                  <span>{summary(r)}</span>
                  <span>
                    {r.historico.find((e) => e.status === "recebida")?.por ?? r.solicitante}
                  </span>
                  <time dateTime={r.atualizadaEm}>{dateTime(r.atualizadaEm)}</time>
                  <StatusBadge status={r.status} />
                  <ChevronRight size={18} />
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
