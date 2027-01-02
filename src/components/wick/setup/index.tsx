import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Boxes,
  CalendarDays,
  ChevronRight,
  FileSearch,
  Inbox,
  LayoutDashboard,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { useSetup } from "@/hooks/use-setup";
import { getLocale, t } from "@/lib/i18n";
import { initials } from "../central/presentation";
import { ListaCarregando, mensagemDeErro } from "../estados-de-lista";
import { Audit } from "./audit";
import { Carts } from "./carts";
import { Chat } from "./chat";
import { CriminalRecords } from "./criminalrecords";
import { InformationCart, type CartTargetInput } from "./informationcart";
import {
  cartTitle,
  pageTitle,
  roleCapabilities,
  type AccessRole,
  type SetupDataWithSupplierContacts,
  type SetupProps,
} from "./model";
import { Badge, Banner, Ledger, LedgerRow, PanelTitle, Row } from "./shared";
import { Supplies } from "./supplies";
import {
  SupplierMemberAvatar,
  SupplierMemberPermissions,
  SuppliersMembersForm,
  type SupplierContactRole,
  type SupplierContactStatus,
  type SupplierMember,
  type SupplierMemberInput,
} from "./suppliers-members-form";
import { Team } from "./team";
import "./setup.css";

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function supplierRoleLabel(role: SupplierContactRole | "administrator"): string {
  const labels: Record<SupplierContactRole | "administrator", string> = {
    operator: t("Operator", "Operador", "Operador"),
    dispatch: t("Dispatcher", "Atendente da central", "Responsable de despacho"),
    manager: t("Manager", "Gestor", "Gestor"),
    administrator: t("Administrator", "Administrador", "Administrador"),
  };
  return labels[role] ?? role;
}

function SupplierStatusBadge({ status }: { status: SupplierContactStatus }) {
  const labels: Record<SupplierContactStatus, string> = {
    ACTIVE: t("Active", "Ativo", "Activo"),
    SUSPENDED: t("Suspended", "Suspenso", "Suspendido"),
    INVITED: t("Pending", "Pendente", "Pendiente"),
  };
  return (
    <Badge active={status === "ACTIVE"} pending={status === "INVITED"}>
      {labels[status]}
    </Badge>
  );
}

function toSupplierMember(record: unknown): SupplierMember | null {
  if (!record || typeof record !== "object") return null;
  const r = record as Partial<SupplierMember>;
  if (typeof r.id !== "string" || typeof r.fullName !== "string") return null;
  return {
    id: r.id,
    fullName: r.fullName,
    email: typeof r.email === "string" ? r.email : "",
    role: r.role ?? "operator",
    status: r.status ?? "ACTIVE",
    locationIds: Array.isArray(r.locationIds) ? r.locationIds : [],
    ...(typeof r.phone === "string" ? { phone: r.phone } : {}),
    ...(typeof r.cpf === "string" ? { cpf: r.cpf } : {}),
    ...(typeof r.cnpj === "string" ? { cnpj: r.cnpj } : {}),
    ...(typeof r.pixKey === "string" ? { pixKey: r.pixKey } : {}),
    ...(typeof r.avatarUrl === "string" ? { avatarUrl: r.avatarUrl } : {}),
  };
}

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem("wick.access_token") : null;
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function persistSupplierMemberApi(payload: SupplierMemberInput): Promise<SupplierMember> {
  const isUpdate = Boolean(payload.id);
  const url = isUpdate
    ? `/api/v1/supplier-members/${encodeURIComponent(payload.id!)}`
    : "/api/v1/supplier-members";
  const res = await fetch(url, {
    method: isUpdate ? "PATCH" : "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message || `HTTP ${res.status}`);
  }
  const body = (await res.json()) as { data?: SupplierMember } | SupplierMember;
  const parsed = toSupplierMember("data" in body && body.data ? body.data : body);
  if (!parsed) {
    throw new Error("Resposta inválida do servidor ao salvar contato do fornecedor.");
  }
  return parsed;
}

function SupplierMembersHub({
  props,
  contacts,
  onCreate,
  onOpenDetail,
}: {
  props: SetupProps;
  contacts: SupplierMember[];
  onCreate: () => void;
  onOpenDetail: (id: string) => void;
}) {
  const { session, data } = props as SetupProps & {
    data: SetupDataWithSupplierContacts;
  };
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const carts = useMemo(() => data.carts ?? [], [data.carts]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return contacts;
    const tokens = q.split(" ").filter(Boolean);
    return contacts.filter((c) => {
      const assigned = carts
        .filter((cart) => c.locationIds.includes(cart.id))
        .map(cartTitle)
        .join(" ");
      const haystack = normalizeSearch(
        [c.fullName, c.email, c.phone, c.cpf, c.cnpj, c.pixKey, supplierRoleLabel(c.role), assigned]
          .filter(Boolean)
          .join(" "),
      );
      const compact = haystack.replace(/\s+/g, "");
      return tokens.every((tok) => haystack.includes(tok) || compact.includes(tok));
    });
  }, [contacts, carts, search]);

  const activeContact =
    filtered.find((c) => c.id === selectedId) ??
    filtered.find((c) => c.id === props.page.id) ??
    filtered[0];

  const assignmentText = (c: SupplierMember) => {
    if (c.role !== "operator") return t("All carts", "Todos os carrinhos", "Todos los carritos");
    return (
      carts
        .filter((cart) => c.locationIds.includes(cart.id))
        .map(cartTitle)
        .join(", ") || t("No assigned cart", "Sem carrinho", "Sin carrito")
    );
  };

  return (
    <>
      <Banner
        title={t(
          "Members Suppliers and access",
          "Membros fornecedores e acessos",
          "Miembros proveedores y accesos",
        )}
        description={t(
          "Grant individual access for supplier contacts with CPF, optional alphanumeric CNPJ and PIX.",
          "Libere acesso individual para contatos de fornecedores com CPF, CNPJ alfanumérico opcional e PIX.",
          "Otorga acceso individual a contactos de proveedores con CPF, CNPJ alfanumérico opcional y PIX.",
        )}
        section="supplier-members"
        add={onCreate}
        icon={Truck}
      />

      <div className="mb-4">
        <div className="relative flex items-center">
          <Search size={18} className="pointer-events-none absolute left-3 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            placeholder={t(
              "Search by supplier contact, CPF, CNPJ or PIX",
              "Buscar por contato, CPF, CNPJ ou PIX",
              "Buscar por contacto, CPF, CNPJ o PIX",
            )}
            aria-label={t(
              "Search supplier contacts",
              "Buscar contatos de fornecedores",
              "Buscar contactos de proveedores",
            )}
            className="w-full rounded-lg border bg-background py-2.5 pr-10 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
              className="absolute right-3 cursor-pointer text-muted-foreground hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="ws-columns">
        <Ledger
          title={`${session.rede} · ${t("Suppliers", "Fornecedores", "Proveedores")}`}
          labels={[
            t("Name and role", "Nome e perfil", "Nombre y perfil"),
            t("Assignment", "Vínculo", "Asignación"),
            t("Access", "Acesso", "Acceso"),
          ]}
          empty={!activeContact}
          footer={
            <>
              <ShieldCheck size={17} />
              {search.trim()
                ? t(
                    `${filtered.length} of ${contacts.length} contacts`,
                    `${filtered.length} de ${contacts.length} contatos`,
                    `${filtered.length} de ${contacts.length} contactos`,
                  )
                : t(
                    "Independent supplier access directory.",
                    "Cadastro independente de acessos de fornecedores.",
                    "Directorio independiente de accesos de proveedores.",
                  )}
            </>
          }
        >
          {filtered.map((c) => (
            <div key={c.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedId(c.id)}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <LedgerRow
                  title={c.fullName}
                  copy={supplierRoleLabel(c.role)}
                  visual={<span className="cw-circle cw-yellow">{initials(c.fullName)}</span>}
                  secondary={assignmentText(c)}
                  status={<SupplierStatusBadge status={c.status} />}
                  selected={activeContact?.id === c.id}
                  select={() => setSelectedId(c.id)}
                />
              </button>
              <button
                type="button"
                onClick={() => onOpenDetail(c.id)}
                aria-label={t(`Open ${c.fullName}`, `Abrir ${c.fullName}`, `Abrir ${c.fullName}`)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/70 hover:text-foreground"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          ))}
        </Ledger>

        <aside className="cw-card ws-panel ws-preview">
          {activeContact ? (
            <>
              <div className="ws-person">
                <SupplierMemberAvatar
                  name={activeContact.fullName}
                  avatarUrl={activeContact.avatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <h2 className="truncate">{activeContact.fullName}</h2>
                  <small className="block truncate">{supplierRoleLabel(activeContact.role)}</small>
                  {activeContact.phone && (
                    <small className="block truncate text-muted-foreground">
                      {activeContact.phone}
                    </small>
                  )}
                </div>
                <SupplierStatusBadge status={activeContact.status} />
              </div>
              <hr />
              <SupplierMemberPermissions role={activeContact.role} />
              <button
                type="button"
                className="cw-button cw-primary ws-bottom cursor-pointer"
                onClick={() => onOpenDetail(activeContact.id)}
              >
                <UserRound size={19} />
                {t("Edit access", "Editar acesso", "Editar acceso")}
              </button>
            </>
          ) : (
            <>
              <PanelTitle
                title={t("Supplier access", "Acesso de fornecedor", "Acceso de proveedor")}
                subtitle={t("No contacts yet", "Nenhum contato ainda", "Sin contactos aún")}
              />
              <p className="mt-3 text-muted-foreground">
                {t(
                  "Click Create access in the banner to register a supplier contact.",
                  "Clique em Criar acesso no banner para cadastrar um contato de fornecedor.",
                  "Haz clic en Crear acceso en el banner para registrar un contacto de proveedor.",
                )}
              </p>
              <button
                type="button"
                className="cw-button cw-primary ws-bottom cursor-pointer"
                onClick={onCreate}
              >
                <Truck size={19} />
                {t("Create access", "Criar acesso", "Crear acceso")}
              </button>
            </>
          )}
        </aside>
      </div>
    </>
  );
}

function FirstSteps({ session, go, openQueue }: SetupProps) {
  const actorRole: AccessRole =
    (session as unknown as { role?: AccessRole }).role ?? "administrator";
  const caps = roleCapabilities(actorRole);
  const canCriminalRecords =
    actorRole === "administrator" || actorRole === "manager" || Boolean(caps.audit);

  const steps = [
    [
      "register-cart",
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
      "cart-compliance",
      Sparkles,
      t("Cart compliance & MCP", "Regularização do carrinho (MCP)", "Regularización (MCP)"),
      t(
        "Resolve agencies, addresses, phones and steps in registered languages, cached by city & state.",
        "Consulte órgãos, endereços, telefones e passos nos idiomas do sistema, salvos por cidade/UF.",
        "Resuelve entidades, direcciones, teléfonos y pasos por ciudad/estado.",
      ),
      () => go({ section: "cart-regulations" as SetupProps["page"]["section"] }),
    ],
    [
      "add-supply",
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
      "grant-access",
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
      "grant-supplier",
      Truck,
      t("Grant access supplier", "Liberar acesso ao fornecedor", "Dar acceso al proveedor"),
      t(
        "Members Suppliers and access — manage supplier contacts, CPF, optional alphanumeric CNPJ and PIX.",
        "Membros fornecedores e acessos — cadastre contatos, CPF, CNPJ alfanumérico opcional e PIX.",
        "Miembros proveedores y accesos — gestiona contactos, CPF, CNPJ alfanumérico y PIX.",
      ),
      () => go({ section: "supplier-members" }),
    ],
    ...(caps.chat
      ? [
          [
            "team-chat",
            MessageSquare,
            t(
              "Team & supplier chat",
              "Chat de equipe e fornecedores",
              "Chat de equipo y proveedores",
            ),
            t(
              "Direct messages and state groups (SP, MG, etc.) with photos and read receipts.",
              "Conversas diretas e grupos por estado (SP, MG, etc.) com fotos e confirmação de leitura.",
              "Chats directos y grupos por estado con fotos y confirmación de lectura.",
            ),
            () => go({ section: "chat" }),
          ] as const,
        ]
      : []),
    ...(canCriminalRecords
      ? [
          [
            "criminal-records",
            FileSearch,
            t("Criminal records & BNMP", "Antecedentes criminais e BNMP", "Antecedentes y BNMP"),
            t(
              "Check CPF warrants and save results in the database (Manager & Administrator only).",
              "Consulte mandados por CPF e salve no banco (exclusivo Manager e Administrator).",
              "Consulta órdenes por CPF y guarda en BD (Manager y Administrator).",
            ),
            () => go({ section: "criminal-records" as SetupProps["page"]["section"] }),
          ] as const,
        ]
      : []),
    ...(caps.audit
      ? [
          [
            "audit-log",
            ShieldAlert,
            t("Audit log", "Auditoria do sistema", "Auditoría del sistema"),
            t(
              "Inspect who created, updated, deleted and accessed records (Administrator only).",
              "Veja quem criou, atualizou, deletou e acessou registros (exclusivo Administrador).",
              "Revisa quién creó, actualizó, eliminó y accedió a registros (solo Administrador).",
            ),
            () => go({ section: "audit" }),
          ] as const,
        ]
      : []),
    [
      "check-queue",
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
          {steps.map(([stepKey, Icon, title, copy, action]) => (
            <Row
              key={stepKey}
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
        <button type="button" className="cw-button cw-primary cursor-pointer" onClick={openQueue}>
          <LayoutDashboard size={20} />
          {t("Open dashboard", "Ver minha operação", "Ver mi operación")}
        </button>
      </section>
    </div>
  );
}

export function Setup(props: SetupProps) {
  const { page, go, session } = props;
  const section = page.section as string;
  const heading = useRef<HTMLHeadingElement>(null);
  const api = useSetup();
  const { query } = api;
  const { data } = query;

  const [localSupplierContacts, setLocalSupplierContacts] = useState<SupplierMember[]>([]);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page]);

  const supplierContacts = useMemo(() => {
    const extData = data as SetupDataWithSupplierContacts | undefined;
    const rawContacts = extData?.supplierContacts ?? extData?.supplierMembers ?? [];
    const byId = new Map<string, SupplierMember>();
    for (const raw of rawContacts) {
      const item = toSupplierMember(raw);
      if (item) byId.set(item.id, item);
    }
    for (const item of localSupplierContacts) byId.set(item.id, item);
    return Array.from(byId.values());
  }, [data, localSupplierContacts]);

  const targetCart = useMemo<CartTargetInput | undefined>(() => {
    if (!page.id || !data?.carts) return undefined;
    const found = data.carts.find((c) => c.id === page.id);
    if (!found) return undefined;
    const extCart = found as typeof found & { state?: string; uf?: string };
    return {
      cartId: found.id,
      cartName: cartTitle(found),
      address: [found.street, found.number, found.district].filter(Boolean).join(", "),
      city: found.city ?? "",
      state: (extCart.state ?? extCart.uf ?? "").toUpperCase(),
    };
  }, [data?.carts, page.id]);

  const hasRecord =
    !page.id ||
    section === "overview" ||
    section === "audit" ||
    section === "chat" ||
    section === "criminal-records" ||
    section === "cart-regulations" ||
    (section === "team"
      ? (data?.members.some((r) => r.id === page.id) ?? false)
      : section === "supplier-members"
        ? supplierContacts.some((r) => r.id === page.id)
        : section === "carts"
          ? (data?.carts.some((r) => r.id === page.id) ?? false)
          : (data?.supplies.some((r) => r.id === page.id) ?? false));

  const refresh = t("Refresh setup", "Atualizar cadastros", "Actualizar datos");

  const isSupplierFormView =
    page.view === "new" ||
    page.view === "member-new" ||
    page.view === "edit" ||
    page.view === "member-edit";

  const editingPerson =
    page.view === "edit" || page.view === "member-edit"
      ? supplierContacts.find((c) => c.id === page.id)
      : undefined;

  const handleSaveSupplierMember = useCallback(
    async (payload: SupplierMemberInput): Promise<SupplierMember> => {
      const saved = await persistSupplierMemberApi(payload);
      setLocalSupplierContacts((prev) => {
        const idx = prev.findIndex((item) => item.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      void query.refetch();
      return saved;
    },
    [query],
  );

  const headingText =
    section === "audit"
      ? t("Audit log", "Auditoria do sistema", "Auditoría del sistema")
      : section === "chat"
        ? t("Chat", "Chat", "Chat")
        : section === "criminal-records"
          ? t("Criminal records & BNMP", "Antecedentes criminais e BNMP", "Antecedentes y BNMP")
          : section === "cart-regulations"
            ? t(
                "Cart compliance & MCP",
                "Regularização do carrinho (MCP)",
                "Regularización del carrito (MCP)",
              )
            : pageTitle(page, data);

  return (
    <div className="ws-setup">
      <div className="cw-heading cw-between">
        <h1 ref={heading} tabIndex={-1}>
          {headingText}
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
          className="ws-refresh cursor-pointer disabled:cursor-not-allowed"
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
      {section === "overview" ? (
        <FirstSteps {...props} />
      ) : section === "audit" ? (
        <Audit session={session} go={go} />
      ) : section === "chat" ? (
        <Chat session={session} />
      ) : section === "criminal-records" ? (
        <CriminalRecords session={session} go={go} />
      ) : section === "cart-regulations" ? (
        <InformationCart session={session} go={go} {...(targetCart ? { cart: targetCart } : {})} />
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
          <button
            type="button"
            className="cw-button cursor-pointer"
            onClick={() => go({ section: page.section })}
          >
            {t("Back", "Voltar", "Volver")}
          </button>
        </div>
      ) : section === "carts" ? (
        <Carts {...props} key={section} data={data} api={api} />
      ) : section === "supplies" ? (
        <Supplies {...props} key={section} data={data} api={api} />
      ) : section === "supplier-members" ? (
        isSupplierFormView ? (
          <SuppliersMembersForm
            {...props}
            key={`supplier-form-${editingPerson?.id ?? "new"}`}
            data={data}
            api={api}
            person={editingPerson}
            {...(page.supplierId ? { supplierId: page.supplierId } : {})}
            saveSupplierMember={handleSaveSupplierMember}
            invite={async () => {
              go({ section: "supplier-members" });
            }}
          />
        ) : (
          <SupplierMembersHub
            props={{ ...props, data } as SetupProps & { data: SetupDataWithSupplierContacts }}
            contacts={supplierContacts}
            onCreate={() => go({ section: "supplier-members", view: "new" })}
            onOpenDetail={(id) => go({ section: "supplier-members", view: "edit", id })}
          />
        )
      ) : (
        <Team {...props} key={section} data={data} api={api} />
      )}
    </div>
  );
}
