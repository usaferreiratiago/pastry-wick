import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  Hash,
  Inbox,
  MapPin,
  MapPinned,
  Pencil,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  UserPlus,
  X,
} from "lucide-react";
import type { Cart, RecordInput } from "@/hooks/use-setup";
import type { Reposicao } from "@/lib/api";
import { t } from "@/lib/i18n";
import { supplyImage } from "@/lib/reposicao/presentation";
import { StatusBadge } from "../central/order";
import { dateTime, initials, orderNumber, shortName, summary } from "../central/presentation";
import {
  Badge,
  Banner,
  Editor,
  Field,
  Info,
  Ledger,
  LedgerRow,
  PanelTitle,
  Row,
  Success,
  Toggle,
} from "./shared";
import {
  cartTitle,
  districtAddress,
  fullAddress,
  googleMapsEmbedUrl,
  googleMapsUrl,
  streetAddress,
  type Controls,
} from "./model";

const ADDRESS_ALIASES: Array<[RegExp, string]> = [
  [/\bav\.?\b/g, "avenida"],
  [/\br\.?\b/g, "rua"],
  [/\bal\.?\b/g, "alameda"],
  [/\btv\.?\b/g, "travessa"],
  [/\brod\.?\b/g, "rodovia"],
];

const BRAZIL_UFS = new Set([
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
]);

function stripAccents(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function extractCartState(cart: Cart): string {
  const rawRecord = cart as Cart & { state?: unknown; uf?: unknown };
  const explicit =
    typeof rawRecord.state === "string"
      ? rawRecord.state.trim()
      : typeof rawRecord.uf === "string"
        ? rawRecord.uf.trim()
        : "";

  const source = explicit || cart.city.trim();
  if (!source) return "";

  const ufMatch = /(?:^|[\s,/\-–—(])([A-Za-z]{2})(?:$|[\s,/\-–—)])/.exec(source);
  if (ufMatch?.[1]) {
    const candidate = ufMatch[1].toUpperCase();
    if (BRAZIL_UFS.has(candidate)) return candidate;
  }

  const parts = source.split(/\s*(?:[-–—/,]|\bstate\b|\bestado\b)\s*/i).filter(Boolean);
  if (parts.length > 1) {
    const tail = parts[parts.length - 1]?.trim() ?? "";
    if (/^[A-Za-z]{2}$/.test(tail)) return tail.toUpperCase();
    if (tail) return tail;
  }

  return explicit ? explicit.toUpperCase() : "";
}

function normalize(value: string) {
  let out = stripAccents(value)
    .replace(/#+/g, " ")
    .replace(/([a-z]+)\.([a-z0-9]+)/g, "$1 $2")
    .replace(/[.,/\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const [pattern, replacement] of ADDRESS_ALIASES) {
    out = out.replace(pattern, replacement);
  }

  return out.replace(/\s+/g, " ").trim();
}

function compactAlnum(value: string) {
  return stripAccents(value).replace(/[^a-z0-9]/g, "");
}

function digitsOnly(value: string) {
  return value.replace(/\D+/g, "");
}

function collectPrimitiveValues(value: unknown, depth = 0, out: string[] = []): string[] {
  if (depth > 2 || value == null) return out;
  if (typeof value === "string" || typeof value === "number") {
    out.push(String(value));
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectPrimitiveValues(item, depth + 1, out);
    return out;
  }
  if (typeof value === "object") {
    for (const val of Object.values(value as Record<string, unknown>)) {
      collectPrimitiveValues(val, depth + 1, out);
    }
  }
  return out;
}

function matchesCart(cart: Cart, cartOrders: Reposicao[], query: string) {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return true;

  const rawValues = [
    ...collectPrimitiveValues(cart),
    cartTitle(cart),
    streetAddress(cart),
    districtAddress(cart),
    extractCartState(cart),
    ...cartOrders.flatMap((order) => [
      order.id,
      orderNumber(order),
      order.local,
      order.solicitante,
    ]),
  ];

  const compactQuery = compactAlnum(query);
  const queryDigits = digitsOnly(query);

  if (compactQuery) {
    const matchesCompact = rawValues.some((v) => compactAlnum(v).includes(compactQuery));
    if (matchesCompact) return true;
  }

  if (queryDigits.length >= 2) {
    const matchesDigits = rawValues.some((v) => digitsOnly(v).includes(queryDigits));
    if (matchesDigits) return true;
  }

  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const joinedText = rawValues.map((v) => normalize(v)).join(" ");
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

function Active({ cart }: { cart: Cart }) {
  return (
    <Badge active={cart.active}>
      {cart.active ? t("Active", "Ativo", "Activo") : t("Inactive", "Inativo", "Inactivo")}
    </Badge>
  );
}

function GoogleMapPreview({
  cart,
}: {
  cart: Pick<Cart, "code" | "name" | "street" | "number" | "district" | "city">;
}) {
  const embedUrl = googleMapsEmbedUrl(cart);
  const externalUrl = googleMapsUrl(cart);
  const address = fullAddress(cart);

  if (!embedUrl || !externalUrl) {
    return (
      <div className="ws-map">
        <span className="cw-circle ws-gold">
          <Store size={18} />
        </span>
        <strong>{cartTitle(cart)}</strong>
        <small>
          {t(
            "Add an address to preview on Google Maps.",
            "Informe um endereço para visualizar no Google Maps.",
            "Agrega una dirección para verla en Google Maps.",
          )}
        </small>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border bg-muted/30">
      <div className="relative aspect-video w-full bg-muted">
        <iframe
          title={`${t("Satellite map of", "Mapa de satélite de", "Mapa satelital de")} ${cartTitle(cart) || address}`}
          src={embedUrl}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
        <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <MapPin size={14} className="shrink-0" />
          <span className="truncate">{address}</span>
        </span>
        <a
          href={externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline"
        >
          {t("Open in Google Maps", "Abrir no Google Maps", "Abrir en Google Maps")}
          <ExternalLink size={13} />
        </a>
      </div>
    </div>
  );
}

const labelCode = () => t("Cart number", "Número do carrinho", "Número del carrito");
const labelName = () => t("Location name", "Nome do ponto", "Nombre del punto");
const labelReference = () => t("Delivery landmark", "Ponto de referência", "Punto de referencia");
const delivery = () => t("Delivery address", "Endereço de entrega", "Dirección de entrega");
const listLabel = () => t("Back to carts", "Voltar aos carrinhos", "Volver a carritos");
const unspecifiedStateLabel = () =>
  t("Unspecified state", "Estado não informado", "Estado no especificado");

function CartEditor({
  selected,
  hasOpenOrders,
  session,
  api,
  go,
}: { selected: Cart | undefined; hasOpenOrders: boolean } & Pick<
  Controls,
  "session" | "go" | "api"
>) {
  const [cart, setCart] = useState<RecordInput<Cart>>(
    selected ?? {
      code: "",
      name: "",
      street: "",
      number: "",
      district: "",
      city: "",
      reference: "",
      active: true,
    },
  );
  function bind(key: Exclude<keyof Cart, "id" | "active">) {
    return {
      value: cart[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setCart({ ...cart, [key]: e.currentTarget.value }),
    };
  }
  async function save() {
    if (!cart.active && hasOpenOrders)
      throw new Error(
        t(
          "Finish open requests before deactivating this cart.",
          "Conclua os pedidos em aberto antes de desativar o carrinho.",
          "Completa los pedidos abiertos antes de desactivar el carrito.",
        ),
      );
    const result = await api.saveCart({
      ...cart,
      code: cart.code.trim(),
      name: cart.name.trim(),
      street: cart.street.trim(),
      number: cart.number.trim(),
      city: cart.city.trim(),
      district: cart.district.trim(),
      reference: cart.reference.trim(),
    });
    go({ section: "carts", view: selected ? "detail" : "saved", id: result.id });
  }
  return (
    <div className="ws-columns">
      <Editor
        save={save}
        busy={api.busy}
        cancel={() =>
          go(
            selected ? { section: "carts", view: "detail", id: selected.id } : { section: "carts" },
          )
        }
        label={
          selected
            ? t("Save changes", "Salvar alterações", "Guardar cambios")
            : t("Register cart", "Cadastrar carrinho", "Registrar carrito")
        }
      >
        <PanelTitle
          title={t("Cart details", "Identificação do carrinho", "Identificación del carrito")}
          subtitle={t(
            "Use the number your team already knows.",
            "Use o número que a equipe já conhece.",
            "Usa el número que el equipo ya conoce.",
          )}
          back={() => go({ section: "carts" })}
        />
        <div className="ws-pair ws-id-pair">
          <Field
            {...bind("code")}
            icon={Hash}
            maxLength={24}
            label={labelCode()}
            pattern="([A-Za-z0-9]|-)+"
            title={t(
              "Letters, numbers or hyphens",
              "Letras, números ou hífens",
              "Letras, números o guiones",
            )}
          />
          <Field {...bind("name")} icon={Store} maxLength={100} label={labelName()} />
        </div>
        <h3>{delivery()}</h3>
        <div className="ws-pair ws-street-pair">
          <Field {...bind("street")} maxLength={160} label={t("Street", "Logradouro", "Calle")} />
          <Field {...bind("number")} maxLength={30} label={t("Number", "Número", "Número")} />
        </div>
        <div className="ws-pair">
          <Field {...bind("district")} maxLength={100} label={t("District", "Bairro", "Barrio")} />
          <Field
            {...bind("city")}
            icon={MapPin}
            maxLength={120}
            label={t("City and state", "Cidade e estado", "Ciudad y estado")}
          />
        </div>
        <Field {...bind("reference")} maxLength={240} label={labelReference()} required={false} />
        {selected && (
          <Toggle
            label={t("Active cart", "Carrinho ativo", "Carrito activo")}
            hint={t(
              "Only active carts can order supplies.",
              "Somente carrinhos ativos podem pedir insumos.",
              "Solo los carritos activos pueden pedir insumos.",
            )}
            checked={cart.active}
            onChange={(active) => setCart({ ...cart, active })}
          />
        )}
      </Editor>
      <aside className="cw-card ws-panel">
        <PanelTitle
          title={t("Delivery preview", "Prévia da entrega", "Vista previa de la entrega")}
          subtitle={t(
            "How this location appears in dispatch.",
            "Assim a central identifica o pedido.",
            "Así identifica la central el pedido.",
          )}
        />
        <div className="ws-tint">
          <Row
            visual={
              <span className="cw-circle ws-gold">
                <Store size={21} />
              </span>
            }
            title={cartTitle(cart) || labelName()}
            copy={session.rede}
          />
          <hr />
          <Row
            visual={<MapPin size={19} />}
            title={streetAddress(cart) || delivery()}
            copy={districtAddress(cart)}
          />
          {cart.reference && <small>{cart.reference}</small>}
        </div>
        {fullAddress(cart) && (
          <div className="mt-4">
            <GoogleMapPreview cart={cart} />
          </div>
        )}
        <h3 className="mt-10 mb-3">
          {t("Before the first order", "Para começar a pedir", "Antes del primer pedido")}
        </h3>
        <Row
          visual={
            <span className="cw-circle cw-yellow">
              <Store size={20} />
            </span>
          }
          title={t("Register the location", "Cadastre o ponto", "Registra el punto")}
          copy={t(
            "Check the delivery address.",
            "Confira o endereço de entrega.",
            "Verifica la dirección de entrega.",
          )}
        />
        <Row
          visual={
            <span className="cw-circle">
              <UserPlus size={20} />
            </span>
          }
          title={t("Assign an operator", "Vincule uma pessoa", "Vincula a una persona")}
          copy={t(
            "Create a personal account.",
            "Crie o acesso do operador.",
            "Crea el acceso del operador.",
          )}
        />
        <Row
          visual={
            <span className="cw-circle">
              <Smartphone size={20} />
            </span>
          }
          title={t("Activate the account", "Ative a conta", "Activa la cuenta")}
          copy={t(
            "Use the code from dispatch.",
            "Use o código da central.",
            "Usa el código de la central.",
          )}
        />
      </aside>
    </div>
  );
}

function CartSaved({ cart, session, go }: { cart: Cart } & Pick<Controls, "session" | "go">) {
  return (
    <>
      <Success
        title={t("Cart registered", "Carrinho cadastrado", "Carrito registrado")}
        description={t(
          "This location now appears in your cart list.",
          "O ponto já aparece na lista de carrinhos da central.",
          "El punto ya aparece en la lista de carritos de la central.",
        )}
        label={t("Registration complete", "Cadastro concluído", "Registro completado")}
      />
      <div className="ws-columns">
        <section className="cw-card ws-panel">
          <PanelTitle title={cartTitle(cart)} subtitle={session.rede} />
          <div className="ws-tint">
            <Row
              visual={
                <span className="cw-circle ws-gold">
                  <Store size={22} />
                </span>
              }
              title={streetAddress(cart)}
              copy={districtAddress(cart)}
            />
          </div>
          <div className="my-5">
            <GoogleMapPreview cart={cart} />
          </div>
          <Info name={labelCode()}>{cart.code}</Info>
          <Info name={labelName()}>{cart.name}</Info>
          {cart.reference && <Info name={labelReference()}>{cart.reference}</Info>}
          <footer className="ws-actions">
            <button className="cw-button" onClick={() => go({ section: "carts", id: cart.id })}>
              <ArrowLeft size={20} />
              {listLabel()}
            </button>
          </footer>
        </section>
        <aside className="cw-card ws-panel">
          <span className="cw-circle cw-yellow">
            <UserPlus size={22} />
          </span>
          <h2 className="mt-6 mb-4">
            {t("Cart access", "Acesso ao carrinho", "Acceso al carrito")}
          </h2>
          <p className="mb-8 text-muted-foreground">
            {t(
              "Assign an operator to request supplies and confirm deliveries here.",
              "Vincule um operador para enviar pedidos e confirmar as entregas neste ponto.",
              "Asigna un operador para pedir insumos y confirmar entregas en este punto.",
            )}
          </p>
          <Row
            visual={
              <span className="cw-circle cw-green">
                <MapPin size={20} />
              </span>
            }
            title={t("Assigned location", "Ponto vinculado", "Punto vinculado")}
            copy={cartTitle(cart)}
          />
          <Row
            visual={
              <span className="cw-circle cw-green">
                <ShieldCheck size={20} />
              </span>
            }
            title={t("Individual access", "Acesso individual", "Acceso individual")}
            copy={t("One code per person.", "Um código por pessoa.", "Un código por persona.")}
          />
          <button
            className="cw-button cw-primary ws-bottom"
            onClick={() => go({ section: "team", view: "new", cartId: cart.id })}
          >
            <UserPlus size={19} />
            {t("Assign an operator", "Vincular operador", "Asignar operador")}
          </button>
        </aside>
      </div>
    </>
  );
}

function Latest({
  order,
  openOrder,
}: {
  order: Reposicao | undefined;
  openOrder: Controls["openOrder"];
}) {
  return (
    <>
      <div className="cw-between mb-5">
        <h3>{t("Latest order", "Último pedido", "Último pedido")}</h3>
        {order && <StatusBadge status={order.status} />}
      </div>
      {order ? (
        <button className="ws-tint ws-order" onClick={() => openOrder(order)}>
          <img src={supplyImage(order.itens[0]?.nome ?? "")} alt="" width="64" />
          <span className="grow">
            <strong>{summary(order)}</strong>
            <small>
              {orderNumber(order)} · {dateTime(order.criadaEm)}
            </small>
          </span>
          <ChevronRight size={18} />
        </button>
      ) : (
        <p className="text-muted-foreground">
          {t("No orders yet.", "Nenhum pedido ainda.", "Aún no hay pedidos.")}
        </p>
      )}
    </>
  );
}

export function Carts({ data, session, orders, page, go, api, openOrder }: Controls) {
  const { carts, members } = data;
  const [search, setSearch] = useState("");
  const [selectedState, setSelectedState] = useState<string>("ALL");
  const [selectedCartId, setSelectedCartId] = useState<string | undefined>(undefined);

  function belongsTo(r: Reposicao, c: Cart) {
    return r.locationId ? r.locationId === c.id : shortName(r.local) === cartTitle(c);
  }

  const ordersByCartId = useMemo(() => {
    const map = new Map<string, Reposicao[]>();
    for (const c of carts) {
      map.set(
        c.id,
        orders.filter((r) => belongsTo(r, c)),
      );
    }
    return map;
  }, [carts, orders]);

  const stateCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of carts) {
      const state = extractCartState(c) || "__UNSPECIFIED__";
      counts.set(state, (counts.get(state) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort(([a], [b]) => {
      if (a === "__UNSPECIFIED__") return 1;
      if (b === "__UNSPECIFIED__") return -1;
      return a.localeCompare(b);
    });
  }, [carts]);

  const activeStateFilter =
    selectedState === "ALL" || stateCounts.some(([code]) => code === selectedState)
      ? selectedState
      : "ALL";

  const stateFilteredCarts = useMemo(() => {
    if (activeStateFilter === "ALL") return carts;
    return carts.filter((c) => (extractCartState(c) || "__UNSPECIFIED__") === activeStateFilter);
  }, [carts, activeStateFilter]);

  const filteredCarts = useMemo(
    () => stateFilteredCarts.filter((c) => matchesCart(c, ordersByCartId.get(c.id) ?? [], search)),
    [stateFilteredCarts, ordersByCartId, search],
  );

  const groupedCarts = useMemo(() => {
    const groups = new Map<string, Cart[]>();
    for (const c of filteredCarts) {
      const key = extractCartState(c) || "__UNSPECIFIED__";
      const list = groups.get(key) ?? [];
      list.push(c);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === "__UNSPECIFIED__") return 1;
      if (b === "__UNSPECIFIED__") return -1;
      return a.localeCompare(b);
    });
  }, [filteredCarts]);

  const listCart =
    filteredCarts.find((c) => c.id === selectedCartId) ??
    filteredCarts.find((c) => c.id === page.id) ??
    filteredCarts[0];
  const cart = carts.find((c) => c.id === page.id) ?? listCart;

  function latest(c: Cart) {
    return (ordersByCartId.get(c.id) ?? [])
      .filter((r) => r.status !== "cancelada")
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))[0];
  }

  if (page.view === "new" || page.view === "edit")
    return (
      <CartEditor
        key={page.id}
        selected={page.view === "new" ? undefined : cart}
        hasOpenOrders={
          !!cart &&
          (ordersByCartId.get(cart.id) ?? []).some(
            (r) => r.status !== "recebida" && r.status !== "cancelada",
          )
        }
        session={session}
        api={api}
        go={go}
      />
    );
  if (page.view === "saved" && cart) return <CartSaved cart={cart} session={session} go={go} />;
  const activeCart = page.view === "detail" ? cart : listCart;
  const order = activeCart && latest(activeCart);
  const operators = activeCart
    ? members.filter((m) => m.locationIds.includes(activeCart.id) && m.status !== "SUSPENDED")
    : [];
  const back = () => go({ section: "carts" });
  const operatorList = activeCart && (
    <>
      {operators.map((member) => (
        <Row
          key={member.id}
          visual={<span className="cw-circle ws-gold">{initials(member.fullName)}</span>}
          title={member.fullName}
          copy={t("Cart operator", "Operador do carrinho", "Operador del carrito")}
          onClick={() => go({ section: "team", view: "detail", id: member.id })}
        />
      ))}
      {!operators.length && activeCart.active && (
        <Row
          visual={
            <span className="cw-circle cw-yellow">
              <UserPlus size={18} />
            </span>
          }
          title={t("Assign an operator", "Vincular operador", "Asignar operador")}
          onClick={() => go({ section: "team", view: "new", cartId: activeCart.id })}
        />
      )}
      {!operators.length && !activeCart.active && (
        <small>
          {t(
            "Activate this cart to assign an operator.",
            "Ative o carrinho para vincular um operador.",
            "Activa el carrito para asignar un operador.",
          )}
        </small>
      )}
    </>
  );
  if (page.view === "detail" && activeCart)
    return (
      <div className="ws-columns">
        <section className="cw-card ws-panel">
          <PanelTitle
            title={t("Delivery location", "Ponto de entrega", "Punto de entrega")}
            subtitle={session.rede}
            back={back}
          >
            <Active cart={activeCart} />
          </PanelTitle>
          <GoogleMapPreview cart={activeCart} />
          <h2 className="mt-7">{streetAddress(activeCart)}</h2>
          <small>{districtAddress(activeCart)}</small>
          {activeCart.reference && (
            <div className="my-7 border-t pt-6">
              <p className="mb-3 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                {labelReference()}
              </p>
              {activeCart.reference}
            </div>
          )}
          <footer className="ws-actions">
            <button className="cw-button" onClick={back}>
              <ArrowLeft size={18} />
              {listLabel()}
            </button>
            <button
              className="cw-button cw-primary"
              onClick={() => go({ section: "carts", view: "edit", id: activeCart.id })}
            >
              <Pencil size={18} />
              {t("Edit cart", "Editar carrinho", "Editar carrito")}
            </button>
          </footer>
        </section>
        <aside className="grid content-start gap-5">
          <section className="cw-card ws-panel">
            <h3>{t("Operators", "Operadores do ponto", "Operadores del punto")}</h3>
            {operatorList}
          </section>
          <section className="cw-card ws-panel">
            <Latest order={order} openOrder={openOrder} />
            {order && (
              <>
                <Info name={t("Requested by", "Solicitante", "Solicitante")}>
                  {order.solicitante}
                </Info>
                <Info name={t("Priority", "Prioridade", "Prioridad")}>
                  {order.prioridade === "urgente" ? t("Urgent", "Urgente", "Urgente") : "Normal"}
                </Info>
                <button className="cw-button cw-primary mt-8" onClick={() => openOrder(order)}>
                  <Inbox size={20} />
                  {t("Open order", "Abrir pedido", "Abrir pedido")}
                </button>
              </>
            )}
          </section>
        </aside>
      </div>
    );
  return (
    <>
      <Banner
        title={t("Delivery locations", "Pontos de entrega", "Puntos de entrega")}
        description={session.rede}
        icon={MapPinned}
        section="carts"
        add={() => go({ section: "carts", view: "new" })}
      />
      <div className="mb-4 flex flex-col gap-3">
        <div className="relative flex items-center">
          <Search size={18} className="pointer-events-none absolute left-3 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            placeholder={t(
              "Search by cart name, address or code",
              "Buscar por nome do carrinho, endereço ou código",
              "Buscar por nombre del carrito, dirección o código",
            )}
            aria-label={t("Search carts", "Buscar carrinhos", "Buscar carritos")}
            className="w-full rounded-lg border bg-background py-2.5 pr-10 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
              className="absolute right-3 text-muted-foreground hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label={t(
            "Filter carts by state",
            "Filtrar carrinhos por estado",
            "Filtrar carritos por estado",
          )}
        >
          <button
            type="button"
            aria-pressed={activeStateFilter === "ALL"}
            onClick={() => setSelectedState("ALL")}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              activeStateFilter === "ALL"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:bg-muted/60"
            }`}
          >
            {t("All states", "Todos os estados", "Todos los estados")} ({carts.length})
          </button>
          {stateCounts.map(([code, count]) => {
            const label = code === "__UNSPECIFIED__" ? unspecifiedStateLabel() : code;
            const selected = activeStateFilter === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedState(code)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-muted/60"
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      </div>
      <style>{`
        .cart-row-no-chevron .cw-chevron,
        .cart-row-no-chevron [data-chevron],
        .cart-row-no-chevron svg.lucide-chevron-right:first-of-type {
          display: none;
        }
      `}</style>
      <div className="ws-columns">
        <Ledger
          title={
            activeStateFilter === "ALL"
              ? t("Organization carts", "Carrinhos da rede", "Carritos de la red")
              : `${t("Carts in", "Carrinhos em", "Carritos en")} ${
                  activeStateFilter === "__UNSPECIFIED__"
                    ? unspecifiedStateLabel()
                    : activeStateFilter
                }`
          }
          labels={[
            t("Location and address", "Ponto e endereço", "Punto y dirección"),
            t("Latest order", "Último pedido", "Último pedido"),
            t("Order status", "Situação do pedido", "Estado del pedido"),
          ]}
          footer={
            <>
              <MapPin size={17} />
              {search.trim() || activeStateFilter !== "ALL"
                ? t(
                    `${filteredCarts.length} of ${carts.length} carts`,
                    `${filteredCarts.length} de ${carts.length} carrinhos`,
                    `${filteredCarts.length} de ${carts.length} carritos`,
                  )
                : session.rede}
            </>
          }
          empty={!listCart}
        >
          {groupedCarts.map(([stateKey, groupCarts]) => {
            const groupLabel = stateKey === "__UNSPECIFIED__" ? unspecifiedStateLabel() : stateKey;
            return (
              <div key={stateKey} className="mb-3 last:mb-0">
                <div className="flex items-center justify-between border-b px-3 py-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  <span>{groupLabel}</span>
                  <span>{groupCarts.length}</span>
                </div>
                {groupCarts.map((c) => {
                  const last = latest(c);
                  const isSelected = c.id === listCart?.id;
                  return (
                    <div key={c.id} className="flex items-center gap-1">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedCartId(c.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedCartId(c.id);
                          }
                        }}
                        className="cart-row-no-chevron min-w-0 flex-1 cursor-pointer"
                      >
                        <LedgerRow
                          selected={isSelected}
                          select={() => setSelectedCartId(c.id)}
                          visual={
                            <span className="cw-circle">
                              <Store size={19} />
                            </span>
                          }
                          title={cartTitle(c)}
                          copy={streetAddress(c)}
                          secondary={
                            last ? (
                              <>
                                <strong>{orderNumber(last)}</strong>
                                <small>{dateTime(last.criadaEm)}</small>
                              </>
                            ) : (
                              "—"
                            )
                          }
                          status={
                            !c.active || !last ? (
                              <Active cart={c} />
                            ) : (
                              <StatusBadge status={last.status} />
                            )
                          }
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => go({ section: "carts", id: c.id, view: "detail" })}
                        aria-label={t(
                          `Open ${cartTitle(c)}`,
                          `Abrir ${cartTitle(c)}`,
                          `Abrir ${cartTitle(c)}`,
                        )}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/70 hover:text-foreground"
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </Ledger>
        {activeCart && (
          <aside className="cw-card ws-panel ws-preview">
            <div className="ws-person">
              <span className="cw-circle ws-gold">
                <Store size={22} />
              </span>
              <div>
                <h2>{cartTitle(activeCart)}</h2>
                <small>{session.rede}</small>
              </div>
              <Active cart={activeCart} />
            </div>
            <hr />
            <Row
              visual={
                <span className="cw-circle">
                  <MapPin size={19} />
                </span>
              }
              title={streetAddress(activeCart)}
              copy={districtAddress(activeCart)}
            />
            <div className="my-4">
              <GoogleMapPreview cart={activeCart} />
            </div>
            {operatorList}
            <hr />
            <Latest order={order} openOrder={openOrder} />
            <button
              className="cw-button cw-primary ws-bottom"
              onClick={() => go({ section: "carts", view: "detail", id: activeCart.id })}
            >
              <Store size={20} />
              {t("View cart", "Ver carrinho", "Ver carrito")}
            </button>
          </aside>
        )}
      </div>
    </>
  );
}
