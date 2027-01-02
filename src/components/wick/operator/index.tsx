import { Bell, ChevronRight, House, Package, PackagePlus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useReposicoes } from "@/hooks/use-reposicoes";
import type { Sessao } from "@/lib/sessao";
import type { Reposicao } from "@/lib/api";
import { t } from "@/lib/i18n";
import { estaEncerrada, ROTULO_STATUS } from "@/lib/reposicao/regras";
import { cartName } from "@/lib/reposicao/presentation";
import { SessionControls } from "../access";
import { ListaCarregando, ListaComErro, ListaVazia, mensagemDeErro } from "../estados-de-lista";
import { WickLogo } from "../logo";
import { NovaReposicaoForm } from "../nova-reposicao-form";
import { Tracking } from "../tracking";
import { CartCard, OrderCard, QuickOrder } from "./cards";
import { shortDate } from "./date";
import { Language } from "../language";

type Tab = "home" | "orders" | "updates" | "profile";
type Select = (id?: string) => void;
type Props = { session: Sessao; orderId: string | undefined; select: Select };

function Updates({ orders, select }: { orders: Reposicao[]; select: Select }) {
  const events = orders
    .flatMap((order) => order.historico.map((event) => ({ order, event })))
    .sort((a, b) => Date.parse(b.event.em) - Date.parse(a.event.em));
  return events.length ? (
    <ul className="divide-y rounded-2xl border bg-white">
      {events.map(({ order, event }) => (
        <li key={`${order.id}-${event.status}-${event.em}`}>
          <button
            type="button"
            className="flex w-full items-center gap-3 px-4 py-5 text-left hover:text-primary"
            onClick={() => select(order.id)}
          >
            <Bell className="shrink-0 text-primary" size={19} />
            <span className="grow">
              <strong>
                {order.codigo} · {ROTULO_STATUS[event.status]}
              </strong>
              <span className="block text-sm text-muted-foreground">
                {event.por} · {shortDate(event.em)}
              </span>
            </span>
            <ChevronRight className="shrink-0" size={18} />
          </button>
        </li>
      ))}
    </ul>
  ) : (
    <ListaVazia titulo={t("No updates yet", "Nenhum aviso ainda", "Sin avisos todavía")} />
  );
}

export function Operator({ session, orderId, select }: Props) {
  const [tab, setTab] = useState<Tab>("home");
  const [draft, setDraft] = useState<{ itemId: string | undefined } | null>(null);
  const requests = useReposicoes({ local: session.local });
  const orders = [...(requests.data ?? [])].sort(
    (a, b) => Date.parse(b.atualizadaEm) - Date.parse(a.atualizadaEm),
  );
  const open = orders.filter((order) => !estaEncerrada(order.status));
  const recent = orders.find((order) => order.status === "recebida");
  const selected = orders.find((order) => order.id === orderId);
  const start = (itemId?: string) => setDraft({ itemId });
  const tabs = [
    ["home", House, t("Home", "Início", "Inicio")],
    ["orders", Package, t("Orders", "Pedidos", "Pedidos")],
    ["updates", Bell, t("Updates", "Avisos", "Avisos")],
    ["profile", UserRound, t("Profile", "Perfil", "Perfil")],
  ] as const;
  const initials =
    session.nome
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((name) => name.charAt(0))
      .join("")
      .toUpperCase() || "W";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, orderId, draft]);

  const notice = requests.isPending ? (
    <ListaCarregando />
  ) : requests.isError ? (
    <ListaComErro
      mensagem={mensagemDeErro(requests.error)}
      aoTentarDeNovo={() => void requests.refetch()}
    />
  ) : null;

  if (draft || orderId)
    return (
      <main className="mx-auto w-full max-w-122.5 px-5 py-5">
        {draft ? (
          <NovaReposicaoForm
            local={session.local}
            solicitante={session.nome}
            endereco={session.endereco}
            initialSupplyId={draft.itemId}
            onBack={() => setDraft(null)}
            onCreate={(request) => {
              setDraft(null);
              select(request.id);
            }}
          />
        ) : selected ? (
          <Tracking key={selected.id} session={session} order={selected} onBack={() => select()} />
        ) : (
          <div className="grid gap-6">
            {notice ?? (
              <ListaVazia
                titulo={t("Order unavailable", "Pedido indisponível", "Pedido no disponible")}
              />
            )}
            <button
              type="button"
              className="min-h-12 rounded-xl bg-primary font-bold text-white"
              onClick={() => select()}
            >
              {t("Back", "Voltar", "Volver")}
            </button>
          </div>
        )}
      </main>
    );

  const newOrder = (
    <button
      type="button"
      className="flex w-full items-center gap-3 rounded-[18px] border bg-white p-3.5 text-left hover:border-primary"
      onClick={() => start()}
    >
      <span className="rounded-full bg-rose-50 p-3 text-primary">
        <PackagePlus size={21} />
      </span>
      <span className="grow">
        <strong>{t("New order", "Novo pedido", "Nuevo pedido")}</strong>
        <span className="block text-sm text-muted-foreground">
          {t("Request more supplies", "Pedir mais insumos", "Pedir más insumos")}
        </span>
      </span>
      <ChevronRight size={18} />
    </button>
  );

  return (
    <div className="mx-auto min-h-dvh max-w-125.25 px-5 pt-6 pb-32 wrap-anywhere md:max-w-237.5 md:px-8 md:pt-10 md:pb-16">
      <header className="mb-8 flex items-center justify-between gap-4 md:mb-12">
        <WickLogo className="w-27.5" />
        <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t bg-white px-1 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] md:static md:gap-2 md:border-0 md:bg-transparent md:p-0">
          {tabs.map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
              className={`group flex min-w-[22%] flex-col items-center gap-1 text-[13px] hover:text-primary md:min-w-0 md:flex-row md:rounded-full md:px-3 md:py-2 md:text-sm ${tab === id ? "font-bold text-primary md:bg-orange-100" : "font-medium text-muted-foreground"}`}
            >
              <span
                className={`flex h-9 w-13.5 items-center justify-center rounded-full md:size-6 ${tab === id ? "bg-[#fce5dc] md:bg-transparent" : ""}`}
              >
                <Icon size={20} strokeWidth={1.8} />
              </span>
              {label}
            </button>
          ))}
        </nav>
        <button
          type="button"
          className="flex items-center gap-3 text-sm font-bold"
          onClick={() => setTab("profile")}
        >
          <span className="line-clamp-2 md:hidden lg:block">{session.nome}</span>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary">
            {initials}
          </span>
        </button>
        <Language />
      </header>
      <main>
        {tab !== "home" && (
          <h1 className="mb-6 text-3xl font-extrabold">{tabs.find(([id]) => id === tab)?.[2]}</h1>
        )}
        {tab === "home" ? (
          <div className="grid gap-7 md:grid-cols-2 md:items-start md:gap-9">
            <div className="grid gap-7">
              <CartCard session={session} active={open[0]} start={start} select={select} />
              {open.length > 0 && <div className="hidden md:block">{newOrder}</div>}
              {recent && (
                <div className="hidden md:block">
                  <OrderCard order={recent} select={select} previous />
                </div>
              )}
            </div>
            <div className="grid gap-7">
              {notice}
              {!!open.length && (
                <section className="grid gap-4">
                  <div className="flex min-h-11 items-center justify-between">
                    <h2 className="text-[21px] font-bold">
                      {t("In progress", "Em andamento", "En curso")}
                    </h2>
                    {open.length > 1 && (
                      <button
                        type="button"
                        className="min-h-11 text-sm font-bold text-primary"
                        onClick={() => setTab("orders")}
                      >
                        {t("All orders", "Ver pedidos", "Ver pedidos")} ({open.length})
                      </button>
                    )}
                  </div>
                  {open[0] && <OrderCard order={open[0]} select={select} />}
                  <div className="md:hidden">{newOrder}</div>
                </section>
              )}
              <QuickOrder start={start} />
              {recent && (
                <div className="md:hidden">
                  <OrderCard order={recent} select={select} previous />
                </div>
              )}
            </div>
          </div>
        ) : tab === "profile" ? (
          <section className="grid gap-5 rounded-2xl border bg-white p-6">
            <h2 className="text-xl font-bold">{session.nome}</h2>
            <p>
              {session.rede}
              <br />
              {cartName(session.local)}
              <br />
              {session.endereco}
            </p>
            <SessionControls />
          </section>
        ) : (
          (notice ??
          (tab === "updates" ? (
            <Updates orders={orders} select={select} />
          ) : (
            <div className="grid items-start gap-4 md:grid-cols-2">
              {newOrder}
              {!orders.length && (
                <ListaVazia
                  titulo={t("No orders yet", "Nenhum pedido ainda", "Aún no hay pedidos")}
                />
              )}
              {orders.map((order) => (
                <OrderCard key={order.id} order={order} select={select} />
              ))}
            </div>
          )))
        )}
      </main>
    </div>
  );
}
