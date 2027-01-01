import type { AccessRole, SetupSection } from "./model";

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "ACCESS_GRANTED"
  | "ACCESS_REVOKED"
  | "STATUS_CHANGE"
  | "LOGIN"
  | "LOGOUT";

export type AuditEntity = SetupSection | "orders" | "auth" | "system";

export type AuditFieldChange = {
  field: string;
  before: string;
  after: string;
};

export type AuditEvent = {
  id: string;
  timestamp: string;
  action: AuditAction;
  entity: AuditEntity;
  entityId: string;
  entityLabel: string;
  actorId: string;
  actorName: string;
  actorRole: AccessRole;
  summary: string;
  changes?: AuditFieldChange[] | undefined;
  requestId?: string | undefined;
  ipAddress?: string | undefined;
  userAgent?: string | undefined;
  metadata?: Record<string, string | number | boolean | null> | undefined;
};

export type AuditInput = Omit<AuditEvent, "id" | "timestamp"> & {
  id?: string | undefined;
  timestamp?: string | undefined;
};

export const AUDIT_STORAGE_KEY = "wick.setup.audit.events.v1";
const MAX_AUDIT_EVENTS = 1000;

const SENSITIVE_FIELD_RE = /(cpf|cnpj|ssn|pix|password|secret|token|authorization)/i;

function maskAuditValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  const raw = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (!SENSITIVE_FIELD_RE.test(field)) return raw;
  if (raw.length <= 4) return "••••";
  return `${raw.slice(0, 2)}•••${raw.slice(-2)}`;
}

export function diffAuditFields(
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined,
  ignoredFields: readonly string[] = ["updatedAt", "createdAt"],
): AuditFieldChange[] {
  const prev = before ?? {};
  const next = after ?? {};
  const keys = Array.from(new Set([...Object.keys(prev), ...Object.keys(next)]));
  const changes: AuditFieldChange[] = [];

  for (const key of keys) {
    if (ignoredFields.includes(key)) continue;
    const prevMasked = maskAuditValue(key, prev[key]);
    const nextMasked = maskAuditValue(key, next[key]);
    if (prevMasked !== nextMasked) {
      changes.push({ field: key, before: prevMasked, after: nextMasked });
    }
  }
  return changes;
}

export function seedAuditEvents(): AuditEvent[] {
  const now = Date.now();
  return [
    {
      id: "aud-seed-1",
      timestamp: new Date(now - 1000 * 60 * 14).toISOString(),
      action: "CREATE",
      entity: "supplier-members",
      entityId: "sup-contact-101",
      entityLabel: "Carlos Mendes (Fornecedor)",
      actorId: "usr-admin-1",
      actorName: "Tiago Ferreira",
      actorRole: "administrator",
      summary: "Criou acesso de fornecedor com CPF e chave PIX (CNPJ opcional).",
      changes: [
        { field: "role", before: "—", after: "operator" },
        { field: "cpf", before: "—", after: "12•••89" },
        { field: "status", before: "—", after: "INVITED" },
      ],
      requestId: "req-8f92a1",
      ipAddress: "187.45.12.90",
    },
    {
      id: "aud-seed-2",
      timestamp: new Date(now - 1000 * 60 * 48).toISOString(),
      action: "UPDATE",
      entity: "team",
      entityId: "mem-204",
      entityLabel: "Lucas Alves",
      actorId: "usr-admin-1",
      actorName: "Tiago Ferreira",
      actorRole: "administrator",
      summary: "Atualizou carrinhos vinculados do operador.",
      changes: [{ field: "locationIds", before: "O24 · MASP", after: "O24 · MASP, O16 · Trianon" }],
      requestId: "req-7c11d4",
      ipAddress: "187.45.12.90",
    },
    {
      id: "aud-seed-3",
      timestamp: new Date(now - 1000 * 60 * 130).toISOString(),
      action: "DELETE",
      entity: "supplies",
      entityId: "sup-09",
      entityLabel: "Embalagem descartável G",
      actorId: "usr-admin-1",
      actorName: "Tiago Ferreira",
      actorRole: "administrator",
      summary: "Removeu insumo descontinuado do catálogo.",
      changes: [{ field: "active", before: "true", after: "deleted" }],
      requestId: "req-3e50b8",
      ipAddress: "187.45.12.90",
    },
  ];
}

export function readAuditEvents(): AuditEvent[] {
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return seedAuditEvents();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return seedAuditEvents();
    return parsed as AuditEvent[];
  } catch {
    return seedAuditEvents();
  }
}

export function writeAuditEvents(events: AuditEvent[]): void {
  try {
    window.localStorage.setItem(
      AUDIT_STORAGE_KEY,
      JSON.stringify(events.slice(0, MAX_AUDIT_EVENTS)),
    );
  } catch {
    // Ignora falhas de quota/storage privado.
  }
}

export function recordAuditEvent(input: AuditInput): AuditEvent {
  const event: AuditEvent = {
    ...input,
    id: input.id ?? `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: input.timestamp ?? new Date().toISOString(),
  };
  const current = readAuditEvents();
  const next = [event, ...current].slice(0, MAX_AUDIT_EVENTS);
  writeAuditEvents(next);
  window.dispatchEvent(new CustomEvent("wick:audit-updated", { detail: event }));
  return event;
}
