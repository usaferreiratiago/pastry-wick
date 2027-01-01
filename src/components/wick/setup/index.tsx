import { useEffect, useRef } from "react";
import {
  Boxes,
  CalendarDays,
  Inbox,
  LayoutDashboard,
  RefreshCw,
  Store,
  Truck,
  UserPlus,
} from "lucide-react";
import { useSetup } from "@/hooks/use-setup";
import { getLocale, t } from "@/lib/i18n";
import { ListaCarregando, mensagemDeErro } from "../estados-de-lista";
import { pageTitle, type SetupDataWithSupplierContacts, type SetupProps } from "./model";
import { Row } from "./shared";
import { Carts } from "./carts";
import { Supplies } from "./supplies";
import { SuppliersMembersForm } from "./suppliers-members-form";
import { Team } from "./team";
import "./setup.css";

function FirstSteps({ session, go, openQueue }: SetupProps) {
  const steps = [
    [
      Store,
      t("Register a cart", "Cadastrar um carrinho", "Registrar un carrito"),
      t(
        "Set the delivery location and street address.",
        "Defina o ponto e o endereço de entrega.",
        "Define el punto y la dirección de entrega.",
      ),
      () => go({ section: "carts", view: "new" }),
    ],
    [
      Boxes,
      t("Add a supply", "Adicionar um insumo", "Añadir un insumo"),
      t(
        "Specify the package size for each order.",
        "Informe a unidade de medida da embalagem.",
        "Indica el tamaño del envase.",
      ),
      () => go({ section: "supplies", view: "new" }),
    ],
    [
      UserPlus,
      t("Grant access", "Liberar acesso", "Dar acceso"),
      t(
        "Assign an operator to one or more carts.",
        "Vincule a pessoa aos carrinhos onde vai atuar.",
        "Asigna un operador a uno o varios carritos.",
      ),
      () => go({ section: "team", view: "new" }),
    ],
    [
      Truck,
      t("Grant access", "Liberar acesso", "Dar acceso"),
      t(
        "Members Suppliers and access — manage supplier contacts, CPF, alphanumeric CNPJ and PIX.",
        "Membros fornecedores e acessos — cadastre contatos, CPF, CNPJ alfanumérico e PIX.",
        "Miembros proveedores y accesos — gestiona contactos, CPF, CNPJ alfanumérico y PIX.",
      ),
      () => go({ section: "supplier-members", view: "new" }),
    ],
    [
      Inbox,
      t("Check the queue", "Conferir a fila", "Revisar la cola"),
      t(
        "See the requests awaiting dispatch.",
        "Confira os pedidos que aguardam a central.",
        "Consulta las solicitudes pendientes.",
      ),
      openQueue,
    ],
  ] as const;
  return (
    <div className="ws-columns ws-intro">
      <section className="ws-brand">
        <img width={136} src="/wick/logo-inverse.svg" alt="Wick" />
        <h2>{session.rede}</h2>
        <p>
          {t(
            "Set up your carts, supplies and team before the first order.",
            "Prepare os pontos, os insumos e os acessos antes de receber o primeiro pedido.",
            "Configura los puntos, insumos y accesos antes de recibir el primer pedido.",
          )}
        </p>
        <img src="/wick/cart.svg" alt="" />
      </section>
      <section className="cw-card ws-panel">
        <h2>{t("First steps", "Primeiros passos", "Primeros pasos")}</h2>
        <p className="mt-4 text-muted-foreground">
          {t(
            "Return here by selecting your organization in the menu.",
            "Você pode voltar a estas opções pelo nome da rede no menu.",
            "Para volver, selecciona tu organización en el menú.",
          )}
        </p>
        <div className="ws-steps">
          {steps.map(([Icon, title, copy, action], index) => (
            <Row
              key={`${title}-${index}`}
              visual={
                <span className="cw-circle cw-yellow">
                  <Icon size={20} />
                </span>
              }
              title={title}
              copy={copy}
              onClick={action}
            />
          ))}
        </div>
        <button className="cw-button cw-primary" onClick={openQueue}>
          <LayoutDashboard size={20} />
          {t("Open dashboard", "Ver minha operação", "Ver mi operación")}
        </button>
      </section>
    </div>
  );
}

export function Setup(props: SetupProps) {
  const { page, go } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  const api = useSetup();
  const { query } = api;
  const { data } = query;
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page]);

  const extData = data as SetupDataWithSupplierContacts | undefined;
  const supplierContacts = extData?.supplierContacts ?? extData?.supplierMembers ?? [];

  const hasRecord =
    !page.id ||
    page.section === "overview" ||
    (page.section === "team"
      ? (data?.members.some((r) => r.id === page.id) ?? false)
      : page.section === "supplier-members"
        ? supplierContacts.some((r) => r.id === page.id)
        : (data?.[page.section].some((r) => r.id === page.id) ?? false));

  const refresh = t("Refresh setup", "Atualizar cadastros", "Actualizar datos");

  return (
    <div className="ws-setup">
      <div className="cw-heading cw-between">
        <h1 ref={heading} tabIndex={-1}>
          {pageTitle(page, data)}
        </h1>
        <div className="cw-date cw-desktop">
          <CalendarDays size={17} />
          {new Date().toLocaleDateString(getLocale(), {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </div>
        <button
          type="button"
          className="ws-refresh"
          aria-label={refresh}
          title={refresh}
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw className={query.isFetching ? "motion-safe:animate-spin" : ""} size={19} />
        </button>
      </div>
      {query.isError && (
        <p role="alert" className="cw-error">
          {mensagemDeErro(query.error)}
        </p>
      )}
      {page.section === "overview" ? (
        <FirstSteps {...props} />
      ) : query.isPending ? (
        <ListaCarregando />
      ) : !data ? null : !hasRecord ? (
        <div className="cw-card ws-panel">
          <p role="alert">
            {t(
              "This record is no longer available.",
              "Este cadastro não está mais disponível.",
              "Este registro ya no está disponible.",
            )}
          </p>
          <button className="cw-button" onClick={() => go({ section: page.section })}>
            {t("Back", "Voltar", "Volver")}
          </button>
        </div>
      ) : page.section === "carts" ? (
        <Carts {...props} key={page.section} data={data} api={api} />
      ) : page.section === "supplies" ? (
        <Supplies {...props} key={page.section} data={data} api={api} />
      ) : page.section === "supplier-members" ? (
        <SuppliersMembersForm
          {...props}
          key={page.section}
          data={data}
          api={api}
          person={undefined}
          {...(page.supplierId ? { supplierId: page.supplierId } : {})}
          invite={async () => {
            go({ section: "supplier-members" });
          }}
        />
      ) : (
        <Team {...props} key={page.section} data={data} api={api} />
      )}
    </div>
  );
}
