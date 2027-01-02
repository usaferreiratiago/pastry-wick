import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  Download,
  FileDiff,
  Globe,
  Hash,
  LockKeyhole,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { getLocale, t } from "@/lib/i18n";
import { initials } from "../central/presentation";
import { readAuditEvents, type AuditAction, type AuditEntity, type AuditEvent } from "./audit-log";
import { roleCapabilities, roleLabel, type AccessRole, type Controls } from "./model";
import { Badge, Banner, Ledger, LedgerRow, PanelTitle, Row } from "./shared";

const AUDIT_ACTIONS: readonly AuditAction[] = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "ACCESS_GRANTED",
  "ACCESS_REVOKED",
  "STATUS_CHANGE",
  "LOGIN",
  "LOGOUT",
];

type ExtendedAuditEntity = AuditEntity | "criminal-records" | "cart-regulations";

const AUDIT_ENTITIES: readonly ExtendedAuditEntity[] = [
  "overview",
  "carts",
  "cart-regulations",
  "supplies",
  "team",
  "supplier-members",
  "criminal-records",
  "chat",
  "audit",
  "orders",
  "auth",
  "system",
];

function actionLabel(action: AuditAction): string {
  const map: Record<AuditAction, string> = {
    CREATE: t("Created", "Criou", "Creó"),
    UPDATE: t("Updated", "Atualizou", "Actualizó"),
    DELETE: t("Deleted", "Deletou", "Eliminó"),
    ACCESS_GRANTED: t("Access granted", "Acesso liberado", "Acceso concedido"),
    ACCESS_REVOKED: t("Access revoked", "Acesso revogado", "Acceso revocado"),
    STATUS_CHANGE: t("Status changed", "Status alterado", "Estado cambiado"),
    LOGIN: t("Sign in", "Entrada", "Inicio de sesión"),
    LOGOUT: t("Sign out", "Saída", "Cierre de sesión"),
  };
  return map[action] ?? action;
}

function entityLabelName(entity: ExtendedAuditEntity): string {
  const map: Record<ExtendedAuditEntity, string> = {
    overview: t("Overview", "Visão geral", "Resumen"),
    carts: t("Carts", "Carrinhos", "Carritos"),
    "cart-regulations": t("Cart compliance", "Regularização (MCP)", "Regularización (MCP)"),
    supplies: t("Supplies", "Insumos", "Insumos"),
    team: t("Team", "Equipe", "Equipo"),
    "supplier-members": t("Suppliers", "Fornecedores", "Proveedores"),
    "criminal-records": t("Criminal records", "Antecedentes / BNMP", "Antecedentes / BNMP"),
    chat: t("Chat", "Chat", "Chat"),
    audit: t("Audit log", "Auditoria", "Auditoría"),
    orders: t("Orders", "Pedidos", "Pedidos"),
    auth: t("Auth", "Autenticação", "Autenticación"),
    system: t("System", "Sistema", "Sistema"),
  };
  return map[entity] ?? String(entity);
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(getLocale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem("wick.access_token") : null;
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchAuditEventsFromApi(params: {
  action: "ALL" | AuditAction;
  entity: "ALL" | ExtendedAuditEntity;
  search: string;
  signal?: AbortSignal;
}): Promise<AuditEvent[]> {
  const query = new URLSearchParams();
  if (params.action !== "ALL") query.set("action", params.action);
  if (params.entity !== "ALL") query.set("entity", params.entity);
  if (params.search.trim()) query.set("q", params.search.trim());
  const qs = query.toString();
  const url = qs ? `/api/v1/audit-logs?${qs}` : "/api/v1/audit-logs";

  const res = await fetch(url, {
    method: "GET",
    credentials: "include",
    headers: getAuthHeaders(),
    ...(params.signal ? { signal: params.signal } : {}),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const body = (await res.json()) as { data?: AuditEvent[] } | AuditEvent[];
  return Array.isArray(body) ? body : (body.data ?? []);
}

function AuditActionBadge({ action }: { action: AuditAction }) {
  const isPositive = action === "CREATE" || action === "ACCESS_GRANTED" || action === "LOGIN";
  const isWarning = action === "UPDATE" || action === "STATUS_CHANGE";
  return (
    <Badge active={isPositive} pending={isWarning}>
      {actionLabel(action)}
    </Badge>
  );
}

function AuditActionIcon({ action }: { action: AuditAction }) {
  if (action === "DELETE" || action === "ACCESS_REVOKED") {
    return <Trash2 size={18} />;
  }
  if (action === "UPDATE" || action === "STATUS_CHANGE") {
    return <FileDiff size={18} />;
  }
  if (action === "ACCESS_GRANTED" || action === "LOGIN") {
    return <UserCheck size={18} />;
  }
  return <Plus size={18} />;
}

export function Audit({
  session,
  go,
  events: externalEvents,
}: Pick<Controls, "session" | "go"> & {
  events?: AuditEvent[] | undefined;
}) {
  const actorRole: AccessRole =
    (session as unknown as { role?: AccessRole }).role ?? "administrator";
  const caps = roleCapabilities(actorRole);
  const canAudit = caps.audit;

  const [events, setEvents] = useState<AuditEvent[]>(() => externalEvents ?? readAuditEvents());
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState<"ALL" | AuditAction>("ALL");
  const [entityFilter, setEntityFilter] = useState<"ALL" | ExtendedAuditEntity>("ALL");
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const syncEvents = useCallback(
    async (signal?: AbortSignal) => {
      if (externalEvents) {
        setEvents(externalEvents);
        setApiError(null);
        return;
      }
      setLoading(true);
      try {
        const remote = await fetchAuditEventsFromApi({
          action: actionFilter,
          entity: entityFilter,
          search,
          ...(signal ? { signal } : {}),
        });
        setEvents(remote);
        setApiError(null);
      } catch (err) {
        if (signal?.aborted) return;
        const cached = readAuditEvents();
        if (cached.length) setEvents(cached);
        setApiError(err instanceof Error ? err.message : "Falha ao carregar auditoria");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [externalEvents, actionFilter, entityFilter, search],
  );

  useEffect(() => {
    if (!canAudit) return;
    if (externalEvents) {
      setEvents(externalEvents);
      return;
    }
    const controller = new AbortController();
    void syncEvents(controller.signal);

    const onLocalAudit = () => {
      void syncEvents();
    };
    window.addEventListener("wick:audit-updated", onLocalAudit);
    return () => {
      controller.abort();
      window.removeEventListener("wick:audit-updated", onLocalAudit);
    };
  }, [canAudit, externalEvents, syncEvents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      const evEntity = ev.entity as ExtendedAuditEntity;
      if (actionFilter !== "ALL" && ev.action !== actionFilter) return false;
      if (entityFilter !== "ALL" && evEntity !== entityFilter) return false;
      if (!q) return true;
      const haystack = [
        ev.id,
        ev.actorName,
        ev.actorId,
        ev.entityLabel,
        ev.entityId,
        ev.summary,
        ev.requestId ?? "",
        ev.ipAddress ?? "",
        actionLabel(ev.action),
        entityLabelName(evEntity),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [events, actionFilter, entityFilter, search]);

  const selected = useMemo(
    () => filtered.find((e) => e.id === selectedId) ?? filtered[0],
    [filtered, selectedId],
  );

  const exportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: "application/json;charset=utf-8;",
    });
    triggerDownload(blob, `wick-audit-${new Date().toISOString().slice(0, 10)}.json`);
  }, [filtered]);

  const exportCsv = useCallback(() => {
    const headers = [
      "id",
      "timestamp",
      "action",
      "entity",
      "entityId",
      "entityLabel",
      "actorId",
      "actorName",
      "actorRole",
      "summary",
      "requestId",
      "ipAddress",
    ];
    const escape = (v: string) => `"${v.replace(/\r?\n/g, " ").replaceAll('"', '""')}"`;
    const rows = filtered.map((ev) =>
      [
        ev.id,
        ev.timestamp,
        ev.action,
        ev.entity,
        ev.entityId,
        ev.entityLabel,
        ev.actorId,
        ev.actorName,
        ev.actorRole,
        ev.summary,
        ev.requestId ?? "",
        ev.ipAddress ?? "",
      ]
        .map(escape)
        .join(","),
    );
    const blob = new Blob(["\uFEFF" + [headers.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    triggerDownload(blob, `wick-audit-${new Date().toISOString().slice(0, 10)}.csv`);
  }, [filtered]);

  const clearFilters = useCallback(() => {
    setSearch("");
    setActionFilter("ALL");
    setEntityFilter("ALL");
  }, []);

  if (!canAudit) {
    return (
      <div className="cw-card ws-panel">
        <PanelTitle
          title={t("Restricted audit log", "Auditoria restrita", "Auditoría restringida")}
          subtitle={roleLabel(actorRole)}
        />
        <div className="mt-4 flex items-start gap-3 rounded-xl border p-4">
          <LockKeyhole size={22} className="mt-0.5 shrink-0 text-destructive" />
          <div>
            <strong className="block">
              {t(
                "Administrator access required",
                "Acesso exclusivo de Administrador",
                "Acceso exclusivo de Administrador",
              )}
            </strong>
            <small className="text-muted-foreground">
              {t(
                "Only the system owner/administrator can inspect creation, update, deletion and access audit logs.",
                "Somente o proprietário/administrador pode visualizar quem criou, atualizou, deletou ou acessou o sistema.",
                "Solo el propietario/administrador puede ver quién creó, actualizó, eliminó o accedió al sistema.",
              )}
            </small>
          </div>
        </div>
        <button
          type="button"
          className="cw-button cursor-pointer mt-4"
          onClick={() => go({ section: "overview" })}
        >
          {t("Back to setup", "Voltar para configuração", "Volver a configuración")}
        </button>
      </div>
    );
  }

  return (
    <>
      <Banner
        title={t("System audit log", "Auditoria do sistema", "Auditoría del sistema")}
        description={t(
          "Track every creation, update, deletion and access event with actor, timestamp and diff.",
          "Acompanhe quem criou, atualizou, deletou e acessou cada registro, com data, hora e diferenças.",
          "Registra quién creó, actualizó, eliminó y accedió a cada registro, con fecha, hora y diferencias.",
        )}
        section="overview"
        add={exportJson}
        icon={ShieldAlert}
      />

      {apiError && !externalEvents && (
        <p role="alert" className="cw-error mb-4">
          {t(
            `Backend audit sync failed (${apiError}). Showing cached records if available.`,
            `Falha ao sincronizar auditoria com o servidor (${apiError}). Exibindo cache local se disponível.`,
            `Error al sincronizar auditoría (${apiError}).`,
          )}
        </p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-60 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            placeholder={t(
              "Search by actor, entity, ID, IP or summary",
              "Buscar por responsável, entidade, ID, IP ou resumo",
              "Buscar por actor, entidad, ID, IP o resumen",
            )}
            aria-label={t("Search audit events", "Buscar eventos de auditoria", "Buscar auditoría")}
            className="w-full rounded-lg border bg-background py-2.5 pr-9 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
              className="absolute right-2.5 top-1/2 cursor-pointer -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.currentTarget.value as "ALL" | AuditAction)}
          aria-label={t("Filter by action", "Filtrar por ação", "Filtrar por acción")}
          className="rounded-lg border bg-background px-3 py-2.5 text-sm"
        >
          <option value="ALL">{t("All actions", "Todas as ações", "Todas las acciones")}</option>
          {AUDIT_ACTIONS.map((act) => (
            <option key={act} value={act}>
              {actionLabel(act)}
            </option>
          ))}
        </select>

        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.currentTarget.value as "ALL" | ExtendedAuditEntity)}
          aria-label={t("Filter by entity", "Filtrar por entidade", "Filtrar por entidad")}
          className="rounded-lg border bg-background px-3 py-2.5 text-sm"
        >
          <option value="ALL">
            {t("All entities", "Todas as entidades", "Todas las entidades")}
          </option>
          {AUDIT_ENTITIES.map((ent) => (
            <option key={ent} value={ent}>
              {entityLabelName(ent)}
            </option>
          ))}
        </select>

        {!externalEvents && (
          <button
            type="button"
            className="cw-button cursor-pointer text-xs disabled:cursor-not-allowed"
            disabled={loading}
            onClick={() => void syncEvents()}
          >
            <RefreshCw size={15} className={loading ? "motion-safe:animate-spin" : ""} />
            {t("Refresh", "Atualizar", "Actualizar")}
          </button>
        )}

        <button type="button" className="cw-button cursor-pointer text-xs" onClick={exportCsv}>
          <Download size={15} />
          CSV
        </button>

        {(search || actionFilter !== "ALL" || entityFilter !== "ALL") && (
          <button type="button" className="cw-button cursor-pointer text-xs" onClick={clearFilters}>
            <RotateCcw size={15} />
            {t("Reset", "Limpar", "Restablecer")}
          </button>
        )}
      </div>

      <div className="ws-columns">
        <Ledger
          title={`${session.rede} · ${t("Audit trail", "Trilha de auditoria", "Registro de auditoría")}`}
          labels={[
            t("Event and actor", "Evento e responsável", "Evento y responsable"),
            t("Entity and time", "Entidade e horário", "Entidad y hora"),
            t("Action", "Ação", "Acción"),
          ]}
          empty={!selected}
          footer={
            <>
              <ShieldCheck size={17} />
              {t(
                `${filtered.length} of ${events.length} audit entries · Administrator only`,
                `${filtered.length} de ${events.length} registros · Exclusivo Administrador`,
                `${filtered.length} de ${events.length} registros · Solo Administrador`,
              )}
            </>
          }
        >
          {filtered.map((ev) => {
            const evEntity = ev.entity as ExtendedAuditEntity;
            return (
              <LedgerRow
                key={ev.id}
                title={ev.entityLabel}
                copy={`${actionLabel(ev.action)} · ${ev.actorName} (${roleLabel(ev.actorRole)})`}
                visual={
                  <span className="cw-circle cw-yellow">
                    <AuditActionIcon action={ev.action} />
                  </span>
                }
                secondary={
                  <span className="block text-left">
                    <strong className="block text-xs">{entityLabelName(evEntity)}</strong>
                    <small className="text-muted-foreground">{formatDateTime(ev.timestamp)}</small>
                  </span>
                }
                status={<AuditActionBadge action={ev.action} />}
                selected={selected?.id === ev.id}
                select={() => setSelectedId(ev.id)}
              />
            );
          })}
        </Ledger>

        <aside className="cw-card ws-panel ws-preview">
          {selected ? (
            <>
              <div className="ws-person">
                <span className="cw-circle ws-gold">{initials(selected.actorName)}</span>
                <div className="min-w-0">
                  <h2 className="truncate">{selected.actorName}</h2>
                  <small className="block truncate">
                    {`${roleLabel(selected.actorRole)} · ${selected.actorId}`}
                  </small>
                </div>
                <AuditActionBadge action={selected.action} />
              </div>

              <hr />

              <p className="mb-4 text-sm">{selected.summary}</p>

              <div className="mb-4 space-y-2">
                <Row
                  visual={<Clock size={17} />}
                  title={t("Timestamp", "Data e hora", "Fecha y hora")}
                  copy={formatDateTime(selected.timestamp)}
                />
                <Row
                  visual={<Hash size={17} />}
                  title={t("Entity & ID", "Entidade e ID", "Entidad e ID")}
                  copy={`${entityLabelName(selected.entity as ExtendedAuditEntity)} · ${selected.entityId}`}
                />
                {selected.ipAddress && (
                  <Row
                    visual={<Globe size={17} />}
                    title={t("Origin / Request", "Origem / Requisição", "Origen / Solicitud")}
                    copy={`${selected.ipAddress}${selected.requestId ? ` · ${selected.requestId}` : ""}`}
                  />
                )}
              </div>

              {selected.changes && selected.changes.length > 0 && (
                <div className="rounded-xl border p-3">
                  <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground">
                    {t("Field changes", "Alterações de campos", "Cambios de campos")}
                  </h3>
                  <div className="space-y-2 text-xs">
                    {selected.changes.map((ch) => (
                      <div key={ch.field} className="rounded-lg bg-muted/40 p-2">
                        <strong className="block">{ch.field}</strong>
                        <span className="block text-destructive line-through">{ch.before}</span>
                        <span className="block text-emerald-700 dark:text-emerald-400">
                          {ch.after}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <PanelTitle
              title={t("Audit details", "Detalhes da auditoria", "Detalles de auditoría")}
              subtitle={t("No matching event", "Nenhum evento encontrado", "Sin eventos")}
            />
          )}
        </aside>
      </div>
    </>
  );
}
