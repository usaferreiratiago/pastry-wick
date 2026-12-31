import { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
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
import { cartTitle, districtAddress, streetAddress, type Controls } from "./model";

function Active({ cart }: { cart: Cart }) {
  return (
    <Badge active={cart.active}>
      {cart.active ? t("Active", "Ativo", "Activo") : t("Inactive", "Inativo", "Inactivo")}
    </Badge>
  );
}

const labelCode = () => t("Cart number", "Número do carrinho", "Número del carrito");
const labelName = () => t("Location name", "Nome do ponto", "Nombre del punto");
const labelReference = () => t("Delivery landmark", "Ponto de referência", "Punto de referencia");
const delivery = () => t("Delivery address", "Endereço de entrega", "Dirección de entrega");
const listLabel = () => t("Back to carts", "Voltar aos carrinhos", "Volver a carritos");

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

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function Carts({ data, session, orders, page, go, api, openOrder }: Controls) {
  const { carts, members } = data;
  const [query, setQuery] = useState("");
  const cart = carts.find((c) => c.id === page.id) ?? carts[0];
  function belongsTo(r: Reposicao, c: Cart) {
    return r.locationId ? r.locationId === c.id : shortName(r.local) === cartTitle(c);
  }
  function latest(c: Cart) {
    return orders
      .filter((r) => r.status !== "cancelada" && belongsTo(r, c))
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))[0];
  }
  if (page.view === "new" || page.view === "edit")
    return (
      <CartEditor
        key={page.id}
        selected={page.view === "new" ? undefined : cart}
        hasOpenOrders={
          !!cart &&
          orders.some(
            (r) => r.status !== "recebida" && r.status !== "cancelada" && belongsTo(r, cart),
          )
        }
        session={session}
        api={api}
        go={go}
      />
    );
  if (page.view === "saved" && cart) return <CartSaved cart={cart} session={session} go={go} />;
  const order = cart && latest(cart);
  const operators = cart
    ? members.filter((m) => m.locationIds.includes(cart.id) && m.status !== "SUSPENDED")
    : [];
  const back = () => go({ section: "carts" });
  const operatorList = cart && (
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
      {!operators.length && cart.active && (
        <Row
          visual={
            <span className="cw-circle cw-yellow">
              <UserPlus size={18} />
            </span>
          }
          title={t("Assign an operator", "Vincular operador", "Asignar operador")}
          onClick={() => go({ section: "team", view: "new", cartId: cart.id })}
        />
      )}
      {!operators.length && !cart.active && (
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
  if (page.view === "detail" && cart)
    return (
      <div className="ws-columns">
        <section className="cw-card ws-panel">
          <PanelTitle
            title={t("Delivery location", "Ponto de entrega", "Punto de entrega")}
            subtitle={session.rede}
            back={back}
          >
            <Active cart={cart} />
          </PanelTitle>
          <div className="ws-map">
            <span className="cw-circle ws-gold">
              <Store size={18} />
            </span>
            <strong>{cartTitle(cart)}</strong>
            <small>{t("Illustration", "Ilustração", "Ilustración")}</small>
          </div>
          <h2 className="mt-7">{streetAddress(cart)}</h2>
          <small>{districtAddress(cart)}</small>
          {cart.reference && (
            <div className="my-7 border-t pt-6">
              <p className="mb-3 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                {labelReference()}
              </p>
              {cart.reference}
            </div>
          )}
          <footer className="ws-actions">
            <button className="cw-button" onClick={back}>
              <ArrowLeft size={18} />
              {listLabel()}
            </button>
            <button
              className="cw-button cw-primary"
              onClick={() => go({ section: "carts", view: "edit", id: cart.id })}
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

  const normalizedQuery = normalizeSearch(query);
  const filteredCarts = normalizedQuery
    ? carts.filter((c) => {
        const haystacks = [c.name, cartTitle(c), c.code].filter(Boolean);
        return haystacks.some((value) => normalizeSearch(value).includes(normalizedQuery));
      })
    : carts;
  const previewCart = filteredCarts.find((c) => c.id === cart?.id) ?? filteredCarts[0];
  const previewOrder = previewCart && latest(previewCart);
  const previewOperators = previewCart
    ? members.filter((m) => m.locationIds.includes(previewCart.id) && m.status !== "SUSPENDED")
    : [];

  return (
    <>
      <Banner
        title={t("Delivery locations", "Pontos de entrega", "Puntos de entrega")}
        description={session.rede}
        icon={MapPinned}
        section="carts"
        add={() => go({ section: "carts", view: "new" })}
      />
      <div className="ws-columns">
        <Ledger
          title={t("Organization carts", "Carrinhos da rede", "Carritos de la red")}
          labels={[
            t("Location and address", "Ponto e endereço", "Punto y dirección"),
            t("Latest order", "Último pedido", "Último pedido"),
            t("Order status", "Situação do pedido", "Estado del pedido"),
          ]}
          footer={
            <>
              <MapPin size={17} />
              {session.rede}
            </>
          }
          empty={!filteredCarts.length}
        >
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border bg-background px-3.5 py-2.5">
            <Search size={17} className="shrink-0 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              placeholder={t(
                "Search cart by name...",
                "Buscar carrinho pelo nome...",
                "Buscar carrito por nombre...",
              )}
              aria-label={t(
                "Search cart by name",
                "Buscar carrinho pelo nome",
                "Buscar carrito por nombre",
              )}
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                <X size={16} />
              </button>
            )}
          </div>
          {filteredCarts.map((c) => {
            const last = latest(c);
            return (
              <LedgerRow
                key={c.id}
                selected={c.id === previewCart?.id}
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
                  !c.active || !last ? <Active cart={c} /> : <StatusBadge status={last.status} />
                }
                select={() => go({ section: "carts", id: c.id, view: "detail" })}
              />
            );
          })}
        </Ledger>
        {previewCart && (
          <aside className="cw-card ws-panel ws-preview">
            <div className="ws-person">
              <span className="cw-circle ws-gold">
                <Store size={22} />
              </span>
              <div>
                <h2>{cartTitle(previewCart)}</h2>
                <small>{session.rede}</small>
              </div>
              <Active cart={previewCart} />
            </div>
            <hr />
            <Row
              visual={
                <span className="cw-circle">
                  <MapPin size={19} />
                </span>
              }
              title={streetAddress(previewCart)}
              copy={districtAddress(previewCart)}
            />
            {previewOperators.map((member) => (
              <Row
                key={member.id}
                visual={<span className="cw-circle ws-gold">{initials(member.fullName)}</span>}
                title={member.fullName}
                copy={t("Cart operator", "Operador do carrinho", "Operador del carrito")}
                onClick={() => go({ section: "team", view: "detail", id: member.id })}
              />
            ))}
            {!previewOperators.length && previewCart.active && (
              <Row
                visual={
                  <span className="cw-circle cw-yellow">
                    <UserPlus size={18} />
                  </span>
                }
                title={t("Assign an operator", "Vincular operador", "Asignar operador")}
                onClick={() => go({ section: "team", view: "new", cartId: previewCart.id })}
              />
            )}
            {!previewOperators.length && !previewCart.active && (
              <small>
                {t(
                  "Activate this cart to assign an operator.",
                  "Ative o carrinho para vincular um operador.",
                  "Activa el carrito para asignar un operador.",
                )}
              </small>
            )}
            <hr />
            <Latest order={previewOrder} openOrder={openOrder} />
            <button
              className="cw-button cw-primary ws-bottom"
              onClick={() => go({ section: "carts", view: "detail", id: previewCart.id })}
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
