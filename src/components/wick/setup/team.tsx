import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  KeyRound,
  LockKeyhole,
  PackagePlus,
  Pencil,
  Search,
  ShieldCheck,
  Store,
  UserRound,
  Users,
  X,
} from "lucide-react";
import type { AccessCode, Cart, Member } from "@/hooks/use-setup";
import { t } from "@/lib/i18n";
import { dateTime, initials, orderNumber, shortName, summary } from "../central/presentation";
import { mensagemDeErro } from "../estados-de-lista";
import { CodeReceipt } from "./access-code";
import { MemberForm, Permissions } from "./member-form";
import { cartTitle, roleLabel, streetAddress, type Controls } from "./model";
import { Badge, Banner, Info, Ledger, LedgerRow, Note, PanelTitle, Row } from "./shared";

type TeamMember = Member & {
  phone?: string | undefined;
  cpf?: string | undefined;
  pixKey?: string | undefined;
  avatarUrl?: string | undefined;
};

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesMember(member: TeamMember, carts: Cart[], query: string) {
  const normalizedQuery = normalizeSearch(query);
  if (!normalizedQuery) return true;

  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const assignedCarts = carts
    .filter((c) => member.locationIds.includes(c.id))
    .map(cartTitle)
    .join(" ");

  const haystack = normalizeSearch(
    [
      member.fullName,
      member.email,
      member.phone,
      member.pixKey,
      roleLabel(member.role),
      member.role,
      assignedCarts,
    ]
      .filter(Boolean)
      .join(" "),
  );
  const compactHaystack = haystack.replace(/\s+/g, "");

  return tokens.every((token) => haystack.includes(token) || compactHaystack.includes(token));
}

function MemberBadge({ status }: { status: Member["status"] }) {
  const labels = {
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

function MemberAvatarBadge({
  member,
  tone = "gold",
}: {
  member: TeamMember;
  tone?: "gold" | "yellow";
}) {
  const src = member.avatarUrl?.trim() ?? "";
  if (src) {
    return (
      <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">
        <img
          src={src}
          alt={member.fullName}
          className="h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      </span>
    );
  }
  return (
    <span className={`cw-circle ${tone === "yellow" ? "cw-yellow" : "ws-gold"} shrink-0`}>
      {initials(member.fullName)}
    </span>
  );
}

function assignment(member: Member, carts: Cart[]) {
  if (member.role !== "operator") return t("All carts", "Todos os carrinhos", "Todos los carritos");
  return (
    carts
      .filter((c) => member.locationIds.includes(c.id))
      .map(cartTitle)
      .join(", ") || t("No assigned cart", "Sem carrinho", "Sin carrito")
  );
}

function Profile({
  person,
  data,
  orders,
  go,
  openOrder,
  issue,
  session,
  api,
}: Controls & { person: TeamMember; issue: () => void }) {
  const own = person.userId === session.userId;
  const operator = person.role === "operator";
  const locations = data.carts.filter((c) => person.locationIds.includes(c.id));
  const recent = orders
    .filter(
      (r) =>
        r.status !== "cancelada" &&
        (!operator ||
          locations.some((c) =>
            r.locationId ? r.locationId === c.id : shortName(r.local) === cartTitle(c),
          )),
    )
    .sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm))
    .slice(0, 3);
  const back = () => go({ section: "team" });
  return (
    <div className="ws-columns">
      <section className="cw-card ws-panel">
        <PanelTitle
          title={t("Profile and access", "Perfil e acesso", "Perfil y acceso")}
          subtitle={session.rede}
          back={back}
        />
        <div className="ws-person ws-tint">
          <MemberAvatarBadge member={person} tone="gold" />
          <div>
            <h2>{person.fullName}</h2>
            <small>{person.email}</small>
          </div>
          <MemberBadge status={person.status} />
        </div>
        {person.phone?.trim() && (
          <Info name={t("Phone", "Telefone", "Teléfono")}>{person.phone.trim()}</Info>
        )}
        {person.cpf?.trim() && <Info name={t("CPF", "CPF", "CPF")}>{person.cpf.trim()}</Info>}
        {person.pixKey?.trim() && (
          <Info name={t("PIX key", "Chave PIX", "Clave PIX")}>{person.pixKey.trim()}</Info>
        )}
        <Info name={t("Role", "Perfil", "Perfil")}>{roleLabel(person.role)}</Info>
        <Info name={t("Cart access", "Carrinhos vinculados", "Carritos vinculados")}>
          {assignment(person, data.carts)}
        </Info>
        {locations.map((cart) => (
          <Row
            key={cart.id}
            visual={
              <span className="cw-circle cw-yellow">
                <Store size={20} />
              </span>
            }
            title={cartTitle(cart)}
            copy={streetAddress(cart)}
            onClick={() => go({ section: "carts", view: "detail", id: cart.id })}
          />
        ))}
        {operator && (
          <Note
            icon={LockKeyhole}
            title={t(
              "Access limited to assigned carts",
              "Acesso restrito aos pontos",
              "Acceso limitado a los puntos",
            )}
          >
            {t(
              "Assign another cart before this operator can place orders there.",
              "Para atuar em outro carrinho, o operador precisa de um vínculo com esse ponto.",
              "El operador necesita autorización antes de pedir para otro carrito.",
            )}
          </Note>
        )}
        {own && (
          <small>
            {t(
              "Ask another manager to change your access.",
              "Peça a outro gestor para alterar seu acesso.",
              "Pide a otro administrador que modifique tu acceso.",
            )}
          </small>
        )}
        <footer className="ws-actions">
          <button className="cw-button cursor-pointer" onClick={back}>
            <ArrowLeft size={19} />
            {t("Back to team", "Voltar à equipe", "Volver al equipo")}
          </button>
          {!own && (
            <button
              disabled={api.busy}
              className="cw-button cw-primary cursor-pointer disabled:cursor-not-allowed"
              onClick={() => go({ section: "team", view: "edit", id: person.id })}
            >
              <Pencil size={18} />
              {t("Edit access", "Editar acesso", "Editar acceso")}
            </button>
          )}
        </footer>
      </section>
      <aside className="cw-card ws-panel">
        <h3>{t("Recent cart activity", "Atividade dos carrinhos", "Actividad de los carritos")}</h3>
        {recent.map((r) => (
          <Row
            key={r.id}
            visual={
              <span className="cw-circle cw-yellow">
                <PackagePlus size={19} />
              </span>
            }
            title={orderNumber(r) + " · " + summary(r)}
            copy={dateTime(r.atualizadaEm) + " · " + shortName(r.local)}
            onClick={() => openOrder(r)}
          />
        ))}
        {!recent.length && (
          <small>
            {t("No recent orders.", "Nenhum pedido recente.", "Sin pedidos recientes.")}
          </small>
        )}
        {person.status !== "SUSPENDED" && !own && (
          <>
            <hr />
            <h3>
              {person.status === "INVITED"
                ? t("First sign-in", "Primeiro acesso", "Primer acceso")
                : t("Password recovery", "Recuperação de senha", "Recuperación de contraseña")}
            </h3>
            <p className="mt-3 mb-6 text-muted-foreground">
              {t(
                "Verify this person’s identity first. A new code replaces the previous one.",
                "Confirme a identidade da pessoa antes de gerar o código. Um novo código substitui o anterior.",
                "Verifica la identidad de la persona antes de generar el código. El nuevo código sustituye al anterior.",
              )}
            </p>
            <button
              className="cw-button ws-bottom cursor-pointer disabled:cursor-not-allowed"
              disabled={api.busy}
              onClick={issue}
            >
              <KeyRound size={20} />
              {person.status === "INVITED"
                ? t(
                    "Generate activation code",
                    "Gerar código de ativação",
                    "Generar código de activación",
                  )
                : t(
                    "Generate recovery code",
                    "Gerar código de recuperação",
                    "Generar código de recuperación",
                  )}
            </button>
          </>
        )}
      </aside>
    </div>
  );
}

type IssueResult = { member: Member; code?: AccessCode; error?: string };

export function Team(props: Controls) {
  const { session, page, go, data, api } = props;
  const [issued, setIssued] = useState<IssueResult>();
  const [search, setSearch] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState<string | undefined>(undefined);
  const lock = useRef<string | null>(null);
  const current = useRef<typeof page | null>(page);
  useEffect(() => {
    current.current = page;
    if (page.view !== "code") setIssued(undefined);
    return () => {
      current.current = null;
    };
  }, [page]);
  const { members, carts } = data;
  const typedMembers = members as TeamMember[];
  const filteredMembers = useMemo(
    () => typedMembers.filter((m) => matchesMember(m, carts, search)),
    [typedMembers, carts, search],
  );
  const listPerson =
    filteredMembers.find((m) => m.id === selectedMemberId) ??
    filteredMembers.find((m) => m.id === page.id) ??
    filteredMembers.find((m) => m.role === "operator") ??
    filteredMembers[0];
  const person =
    typedMembers.find((m) => m.id === page.id) ??
    typedMembers.find((m) => m.role === "operator") ??
    typedMembers[0];
  async function issue(member: Member) {
    if (
      current.current !== page ||
      member.userId === session.userId ||
      member.status === "SUSPENDED" ||
      lock.current === member.id
    )
      return;
    lock.current = member.id;
    let result: IssueResult;
    try {
      const code = await api.issueCode(
        member.id,
        member.status === "INVITED" ? "activation" : "recovery",
      );
      result = { member, code };
    } catch (e) {
      result = { member, error: mensagemDeErro(e) };
    } finally {
      if (lock.current === member.id) lock.current = null;
    }
    if (current.current === page) {
      setIssued(result);
      go({ section: "team", view: "code", id: member.id });
    }
  }
  if (page.view === "new" || (page.view === "edit" && person?.userId !== session.userId)) {
    return (
      <MemberForm
        key={`${page.view}-${page.id ?? "new"}`}
        person={page.view === "new" ? undefined : person}
        invite={issue}
        api={api}
        go={go}
        data={data}
        page={page}
      />
    );
  }
  if (page.view === "code" && person && issued?.member.id === person.id) {
    if (person.status !== issued.member.status || person.role !== issued.member.role) {
      return (
        <section className="cw-card ws-panel">
          <PanelTitle
            title={person.fullName}
            back={() => go({ section: "team", view: "detail", id: person.id })}
          >
            <MemberBadge status={person.status} />
          </PanelTitle>
          <p role="status">
            {t(
              "This member’s access changed. Review the profile before issuing another code.",
              "O acesso mudou. Confira o perfil antes de gerar outro código.",
              "El acceso ha cambiado. Revisa el perfil antes de generar otro código.",
            )}
          </p>
        </section>
      );
    }
    return (
      <CodeReceipt
        member={person}
        code={issued.code}
        error={issued.error ?? ""}
        back={() => {
          setIssued(undefined);
          go({ section: "team" });
        }}
        busy={api.busy}
        retry={() => void issue(person)}
      />
    );
  }
  if (page.view === "detail" && person)
    return <Profile {...props} person={person} issue={() => void issue(person)} />;
  const open = (member: Member) => go({ section: "team", view: "detail", id: member.id });
  return (
    <>
      <Banner
        title={t("Team members", "Pessoas da rede", "Personas de la red")}
        description={t(
          "Each person signs in to Wick with their own account.",
          "Cada pessoa acessa a Wick com a própria conta.",
          "Cada persona accede a Wick con su propia cuenta.",
        )}
        section="team"
        add={() => go({ section: "team", view: "new" })}
        icon={Users}
      />
      <div className="mb-4">
        <div className="relative flex items-center">
          <Search size={18} className="pointer-events-none absolute left-3 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            placeholder={t(
              "Search by person name",
              "Buscar pelo nome da pessoa",
              "Buscar por nombre de la persona",
            )}
            aria-label={t(
              "Search team members",
              "Buscar pessoas da equipe",
              "Buscar personas del equipo",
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
      <style>{`
        .team-row-no-chevron .cw-chevron,
        .team-row-no-chevron [data-chevron],
        .team-row-no-chevron svg.lucide-chevron-right:first-of-type {
          display: none;
        }
      `}</style>
      <div className="ws-columns">
        <Ledger
          title={session.rede + " · " + t("Team", "Equipe", "Equipo")}
          labels={[
            t("Name and role", "Nome e perfil", "Nombre y perfil"),
            t("Assignment", "Vínculo", "Asignación"),
            t("Access", "Acesso", "Acceso"),
          ]}
          empty={!listPerson}
          footer={
            <>
              <ShieldCheck size={17} />
              {search.trim()
                ? t(
                    `${filteredMembers.length} of ${members.length} members`,
                    `${filteredMembers.length} de ${members.length} pessoas`,
                    `${filteredMembers.length} de ${members.length} personas`,
                  )
                : t(
                    "Roles determine allowed actions.",
                    "O perfil define as ações permitidas.",
                    "El perfil define las acciones permitidas.",
                  )}
            </>
          }
        >
          {filteredMembers.map((m) => (
            <div key={m.id} className="flex items-center gap-1">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setSelectedMemberId(m.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedMemberId(m.id);
                  }
                }}
                className="team-row-no-chevron min-w-0 flex-1 cursor-pointer"
              >
                <LedgerRow
                  title={m.fullName}
                  copy={roleLabel(m.role)}
                  visual={<span className="cw-circle cw-yellow">{initials(m.fullName)}</span>}
                  secondary={assignment(m, carts)}
                  status={<MemberBadge status={m.status} />}
                  selected={listPerson?.id === m.id}
                  select={() => setSelectedMemberId(m.id)}
                />
              </div>
              <button
                type="button"
                onClick={() => open(m)}
                aria-label={t(`Open ${m.fullName}`, `Abrir ${m.fullName}`, `Abrir ${m.fullName}`)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/70 hover:text-foreground"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          ))}
        </Ledger>
        {listPerson && (
          <aside className="cw-card ws-panel ws-preview">
            <div className="ws-person">
              <MemberAvatarBadge member={listPerson} tone="gold" />
              <div>
                <h2>{listPerson.fullName}</h2>
                <small>{roleLabel(listPerson.role)}</small>
                {listPerson.phone?.trim() && (
                  <small className="block text-muted-foreground">{listPerson.phone.trim()}</small>
                )}
              </div>
              <MemberBadge status={listPerson.status} />
            </div>
            <hr />
            <Permissions role={listPerson.role} />
            <button
              className="cw-button cw-primary ws-bottom cursor-pointer"
              onClick={() => open(listPerson)}
            >
              <UserRound size={19} />
              {t("View access", "Ver acesso", "Ver acceso")}
            </button>
          </aside>
        )}
      </div>
    </>
  );
}
