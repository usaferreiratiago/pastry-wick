import { z } from "zod";
import { t } from "@/lib/i18n";
import { ErroDeApi } from "./client";

const id = z.string().min(1);
const active = z.boolean();
export const cartSchema = z.object({
  id,
  code: id,
  name: id,
  street: z.string(),
  number: z.string(),
  district: z.string(),
  city: z.string(),
  reference: z.string(),
  active,
});
export const supplySchema = z.object({
  id,
  name: id,
  packaging: id,
  content: z.string(),
  minQuantity: z.number().int().positive(),
  maxQuantity: z.number().int().positive().max(999),
  active,
});
export const memberSchema = z.object({
  id,
  userId: id,
  fullName: id,
  email: id,
  role: z.enum(["operator", "dispatch", "manager"]),
  locationIds: z.array(id),
  status: z.enum(["INVITED", "ACTIVE", "SUSPENDED"]),
});
const setupSchema = z.object({
  carts: z.array(cartSchema),
  supplies: z.array(supplySchema),
  members: z.array(memberSchema),
});
const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/), expiresAt: z.iso.datetime() });
export type Cart = z.infer<typeof cartSchema>;
export type Supply = z.infer<typeof supplySchema>;
export type Member = z.infer<typeof memberSchema>;
export type SetupData = z.infer<typeof setupSchema>;
export type AccessCode = z.infer<typeof codeSchema>;
export type Purpose = "activation" | "recovery";
export type RecordInput<T extends { id: string }> = Omit<T, "id"> & { id?: string | undefined };
export type MemberInput = Omit<RecordInput<Member>, "userId"> & { userId?: string | undefined };
export interface SetupApi {
  read: (signal?: AbortSignal) => Promise<SetupData>;
  saveCart: (value: RecordInput<Cart>) => Promise<Cart>;
  saveSupply: (value: RecordInput<Supply>) => Promise<Supply>;
  saveMember: (value: MemberInput) => Promise<Member>;
  issueCode: (memberId: string, purpose: Purpose) => Promise<AccessCode>;
}

export function setupError(status = 0) {
  return new ErroDeApi(() => {
    switch (status) {
      case 401:
        return t(
          "Sign in again to continue.",
          "Entre novamente para continuar.",
          "Vuelve a iniciar sesión.",
        );
      case 403:
        return t(
          "You don’t have permission for this change.",
          "Você não tem permissão para fazer esta alteração.",
          "No tienes permiso para hacer este cambio.",
        );
      case 409:
        return t(
          "This change conflicts with an existing record or open order.",
          "Há um conflito com um cadastro ou pedido em aberto.",
          "Hay un conflicto con un registro o pedido abierto.",
        );
      case 400:
        return t(
          "Check the details and try again.",
          "Confira os dados e tente novamente.",
          "Revisa los datos y vuelve a intentarlo.",
        );
      case 429:
        return t(
          "Too many attempts. Try again later.",
          "Muitas tentativas. Tente mais tarde.",
          "Demasiados intentos. Inténtalo más tarde.",
        );
      default:
        return t(
          "Could not reach the service. Try again.",
          "Não foi possível acessar o serviço. Tente novamente.",
          "Servicio no disponible. Inténtalo de nuevo.",
        );
    }
  }, status);
}

async function send<T>(
  path: string,
  schema: z.ZodType<T>,
  method = "GET",
  value?: object,
  signal?: AbortSignal,
) {
  try {
    const r = await fetch("/api/v1/setup" + path, {
      method,
      cache: "no-store",
      signal: signal ?? null,
      headers: { "Content-Type": "application/json" },
      body: value ? JSON.stringify(value) : null,
    });
    if (!r.ok) throw setupError(r.status);
    return schema.parse(await r.json());
  } catch (e) {
    if (e instanceof ErroDeApi || signal?.aborted) throw e;
    throw setupError();
  }
}
function save<T>(path: string, schema: z.ZodType<T>, input: { id?: string | undefined }) {
  const { id, ...body } = input;
  return send(path + (id ? "/" + encodeURIComponent(id) : ""), schema, id ? "PATCH" : "POST", body);
}
export const remoteSetup: SetupApi = {
  read: (signal) => send("", setupSchema, "GET", undefined, signal),
  saveCart: (input) => save("/carts", cartSchema, input),
  saveSupply: (input) => save("/supplies", supplySchema, input),
  saveMember: (input) => {
    const { id, fullName, email, role, locationIds, status } = input;
    const data = { id, fullName, email, role, locationIds, ...(id ? { status } : {}) };
    return save("/members", memberSchema, data);
  },
  issueCode: (memberId, purpose) =>
    send("/members/" + encodeURIComponent(memberId) + "/code", codeSchema, "POST", { purpose }),
};
