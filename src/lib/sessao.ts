import { z } from "zod";
import type { Perfil } from "./api/types";

export type AssignedLocation = { id: string; name: string; address: string | null };
export type Sessao = {
  canManageSetup?: boolean;
  locations?: AssignedLocation[];
  userId: string;
  tenantId: string;
  nome: string;
  local: string;
  rede: string;
  perfil: Perfil;
  locationId: string | null;
  endereco: string | null;
};

const context = z.object({
  canManageSetup: z.boolean().default(false),
  locations: z
    .array(z.object({ id: z.string(), name: z.string(), address: z.string().nullable() }))
    .optional(),
  userId: z.string().min(1),
  tenantId: z.string().min(1),
  fullName: z.string().min(1),
  tenantName: z.string(),
  profile: z.enum(["operador", "central"]),
  locationId: z.string().nullable(),
  locationName: z.string().nullable(),
  locationAddress: z.string().nullable(),
});

export const SESSAO_EXEMPLO: Record<Perfil, Sessao> = {
  operador: {
    userId: "lucas",
    tenantId: "demo",
    nome: "Lucas Alves",
    local: "Carrinho 024 · MASP",
    rede: "Pastel da Vila",
    perfil: "operador",
    locationId: "024",
    endereco: "Av. Paulista, 1578",
  },
  central: {
    userId: "ana",
    canManageSetup: true,
    tenantId: "demo",
    nome: "Ana Souza",
    local: "Central",
    rede: "Pastel da Vila",
    perfil: "central",
    locationId: null,
    endereco: null,
  },
};

let current: Sessao | null = null;
let revision = 0;
export const activeSession = () => current;
export const sessionRevision = () => revision;
export const sessionQueryKey = ["session"] as const;

/** Never identify a private query by a cart's display name. */
export function sessionScope(session: Sessao | null = current) {
  return session
    ? JSON.stringify([
        session.tenantId,
        session.userId,
        session.perfil,
        session.locationId,
        session.canManageSetup,
      ])
    : null;
}

export function clearSession() {
  revision++;
  current = null;
}
export async function readSession(signal: AbortSignal) {
  const started = revision;
  const res = await fetch("/api/v1/replenishments/context", { cache: "no-store", signal });
  if (signal.aborted || started !== revision) return null;
  if (res.status === 401 || res.status === 403) {
    clearSession();
    return null;
  }
  if (!res.ok) throw new Error("Cannot read the current session");
  const user = context.parse(await res.json());
  if (signal.aborted || started !== revision) return null;
  const next = {
    userId: user.userId,
    canManageSetup: user.canManageSetup,
    ...(user.locations ? { locations: user.locations } : {}),
    tenantId: user.tenantId,
    nome: user.fullName,
    local: user.locationName ?? "",
    perfil: user.profile,
    rede: user.tenantName,
    locationId: user.locationId,
    endereco: user.locationAddress,
  };
  if (sessionScope(current) !== sessionScope(next)) revision++;
  current = next;
  return current;
}
