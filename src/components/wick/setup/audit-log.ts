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

export function readAuditEvents(): AuditEvent[] {
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AuditEvent[]) : [];
  } catch {
    return [];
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
