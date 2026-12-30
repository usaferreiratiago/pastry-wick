import { t } from "@/lib/i18n";
import { sessionRevision } from "@/lib/sessao";
import { z } from "zod";

import { ErroDeApi, kindForStatus, type ApiErrorKind, type WickApi } from "./client";
import type { AcaoReposicaoInput, Insumo, Reposicao, StatusReposicao } from "./types";

const messages: Record<ApiErrorKind, () => string> = {
  network: () =>
    t(
      "Could not reach the server. Check your connection.",
      "Não foi possível falar com o servidor. Verifique a conexão.",
      "No se pudo conectar con el servidor. Revisa la conexión.",
    ),
  unauthorized: () =>
    t(
      "Your session expired. Sign in again.",
      "Sua sessão expirou. Entre novamente.",
      "Tu sesión caducó. Vuelve a iniciar sesión.",
    ),
  forbidden: () =>
    t(
      "You do not have permission to perform this action.",
      "Você não tem permissão para realizar esta ação.",
      "No tienes permiso para realizar esta acción.",
    ),
  notFound: () =>
    t(
      "The requested record could not be found.",
      "O registro solicitado não foi encontrado.",
      "No se encontró el registro solicitado.",
    ),
  conflict: () =>
    t(
      "The request changed. Refresh the list to see its current status.",
      "A reposição mudou. Atualize a lista para conferir o andamento.",
      "La solicitud cambió. Actualiza la lista para consultar su estado.",
    ),
  invalid: () =>
    t(
      "Review the request details.",
      "Revise os dados da reposição.",
      "Revisa los datos de la solicitud.",
    ),
  server: () =>
    t(
      "The server could not complete this action. Try again.",
      "O servidor não conseguiu concluir a ação. Tente novamente.",
      "El servidor no pudo completar esta acción. Inténtalo de nuevo.",
    ),
};

// Only known codes affect user guidance. Raw messages can contain internal details.
const byCode = new Map([
  ["UNAUTHENTICATED", messages.unauthorized],
  ["FORBIDDEN", messages.forbidden],
  ["NOT_FOUND", messages.notFound],
  ["INVALID_INPUT", messages.invalid],
  [
    "MISSING_IDEMPOTENCY_KEY",
    () =>
      t(
        "Could not identify this submission attempt.",
        "Não foi possível identificar a tentativa de envio.",
        "No se pudo identificar este intento de envío.",
      ),
  ],
  ["VERSION_CONFLICT", messages.conflict],
  ["INVALID_TRANSITION", messages.conflict],
  [
    "IDEMPOTENCY_CONFLICT",
    () =>
      t(
        "This attempt already used different details. Check the request.",
        "A tentativa já foi usada com outros dados. Confira o pedido.",
        "Este intento ya se usó con otros datos. Revisa la solicitud.",
      ),
  ],
  [
    "SUPPLY_UNAVAILABLE",
    () =>
      t(
        "A supply is no longer available. Review the items in your request.",
        "Um insumo ficou indisponível. Revise os itens do pedido.",
        "Un insumo dejó de estar disponible. Revisa los artículos de tu solicitud.",
      ),
  ],
  [
    "RATE_LIMITED",
    () =>
      t(
        "Wait a moment, then check the request status.",
        "Aguarde um momento e confira o andamento do pedido.",
        "Espera un momento y consulta el estado de la solicitud.",
      ),
  ],
  ["SERVICE_UNAVAILABLE", messages.server],
]);

function httpError(status: number, body: string, path: string) {
  let code: string | undefined;
  try {
    const responseCode: unknown = JSON.parse(body)?.code;
    if (typeof responseCode === "string" && byCode.has(responseCode)) code = responseCode;
  } catch {
    // Keep the HTTP category even if the response contains no JSON.
  }
  const message = code ? byCode.get(code) : undefined;
  if (status === 409 && path.endsWith("/claim") && (!code || message === messages.conflict)) {
    return new ErroDeApi(
      () =>
        t(
          "The request changed. Check the queue to see who claimed it.",
          "A reposição mudou. Confira quem assumiu o pedido na fila.",
          "La solicitud cambió. Consulta en la cola quién se hizo cargo.",
        ),
      status,
      code,
    );
  }
  return new ErroDeApi(message ?? messages[kindForStatus(status)], status, code);
}

const text = z.string().min(1);
const versionField = z.number().int().positive();
const timestamp = z.iso.datetime();
const person = z.object({ id: text, name: text });
const product = z.object({ productId: text, name: text, unit: text });
const supply = product
  .extend({
    minQuantity: z.number().int().positive().optional(),
    maxQuantity: z.number().int().positive().max(999).optional(),
  })
  .transform((p): Insumo => ({
    id: p.productId,
    nome: p.name,
    ...(p.minQuantity ? { minQuantity: p.minQuantity } : {}),
    ...(p.maxQuantity ? { maxQuantity: p.maxQuantity } : {}),
    unidadeMedida: p.unit,
  }));

const statuses = {
  REQUESTED: "solicitada",
  CLAIMED: "assumida",
  DISPATCHED: "despachada",
  RECEIVED: "recebida",
} as const satisfies Record<string, StatusReposicao>;

const status = z
  .enum(["REQUESTED", "CLAIMED", "DISPATCHED", "RECEIVED"])
  .transform((s) => statuses[s]);
const event = z.object({ status, version: versionField, actor: person, at: timestamp });
const requestSchema = z
  .object({
    id: text,
    code: text,
    locationId: text,
    locationName: text,
    locationAddress: z.string().nullish(),
    priority: z.enum(["URGENT", "NORMAL"]),
    note: z.string().nullish(),
    items: z.array(product.extend({ quantity: z.number().int().positive() })).min(1),
    status,
    version: versionField,
    requestedBy: person,
    claimedBy: person.nullable(),
    courierName: text.nullable(),
    estimatedArrivalAt: timestamp.nullable(),
    history: z.array(event).min(1),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .transform((r): Reposicao => ({
    id: r.id,
    codigo: r.code,
    locationId: r.locationId,
    local: r.locationName,
    locationAddress: r.locationAddress ?? null,
    solicitante: r.requestedBy.name,
    prioridade: r.priority === "URGENT" ? "urgente" : "normal",
    observacao: r.note ?? "",
    itens: r.items.map((item) => ({
      insumoId: item.productId,
      nome: item.name,
      unidadeMedida: item.unit,
      quantidade: item.quantity,
    })),
    status: r.status,
    version: r.version,
    responsavel: r.claimedBy?.name ?? null,
    responsavelId: r.claimedBy?.id ?? null,
    courierName: r.courierName,
    estimatedArrivalAt: r.estimatedArrivalAt,
    historico: r.history
      .sort((a, b) => a.version - b.version)
      .map((e) => ({
        status: e.status,
        em: e.at,
        por: e.actor.name,
      })),
    criadaEm: r.createdAt,
    atualizadaEm: r.updatedAt,
  }));

interface HttpOptions {
  /** API origin or URL ending in /api/v1. */
  baseUrl: string;
  obterToken?: () => string | null;
  getLocationId?: () => string | null;
}

/** WICK-01 adapter. Display names never establish permissions. */
export function criarHttpApi({ baseUrl, obterToken, getLocationId }: HttpOptions): WickApi {
  const origin = baseUrl.replace(/\/+$/, "");
  const base = origin.endsWith("/api/v1") ? origin : `${origin}/api/v1`;

  function requireLocationId() {
    const id = getLocationId?.();
    if (!id)
      throw new ErroDeApi(
        () =>
          t(
            "Select a cart to continue.",
            "Selecione um carrinho para continuar.",
            "Selecciona un carrito para continuar.",
          ),
        400,
        "INVALID_INPUT",
      );
    return id;
  }

  async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    init: RequestInit = {},
  ): Promise<T> {
    const token = obterToken?.();
    const revision = sessionRevision();
    if (base !== "/api/v1" && !token)
      throw new ErroDeApi(messages.unauthorized, 401, "UNAUTHENTICATED");
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (init.body) headers.set("Content-Type", "application/json");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    let response: Response;
    let body: string;
    try {
      response = await fetch(`${base}${path}`, { ...init, headers, signal: controller.signal });
      body = await response.text();
    } catch {
      throw new ErroDeApi(messages.network);
    } finally {
      clearTimeout(timeout);
    }
    // A cookie-based login can change while this response or a paginated list is in flight.
    if (base === "/api/v1" && revision !== sessionRevision()) {
      throw new ErroDeApi(messages.unauthorized, 401, "UNAUTHENTICATED");
    }
    if (!response.ok) throw httpError(response.status, body, path);
    try {
      return schema.parse(JSON.parse(body));
    } catch {
      throw new ErroDeApi(
        () =>
          t(
            "The server returned an invalid response.",
            "O servidor enviou uma resposta inválida.",
            "El servidor devolvió una respuesta no válida.",
          ),
        response.status,
      );
    }
  }

  async function list<T>(path: string, item: z.ZodType<T>, locationId?: string): Promise<T[]> {
    const schema = z.object({
      items: z.array(item),
      total: z.number().int().nonnegative(),
      page: z.number().int().positive(),
      limit: z.number().int().min(1).max(100),
    });
    const query = new URLSearchParams();
    if (locationId) query.set("locationId", locationId);
    const result: T[] = [];
    const token = obterToken?.();
    let pages = 1;
    for (let page = 1; page <= pages; page++) {
      query.set("page", String(page));
      query.set("limit", "100");
      const data = await request(`${path}?${query}`, schema);
      if (obterToken?.() !== token) throw new ErroDeApi(messages.unauthorized, 401);
      if (data.page !== page)
        throw new ErroDeApi(
          () =>
            t(
              "The server returned an invalid page.",
              "O servidor enviou uma página inválida.",
              "El servidor devolvió una página no válida.",
            ),
          200,
        );
      if (page === 1) pages = Math.ceil(data.total / data.limit);
      result.push(...data.items);
      if (data.items.length === 0 || result.length >= data.total) break;
    }
    return result;
  }

  async function send(path: string, body: object, key: string | undefined) {
    if (!key || !/^[!-~]+$/.test(key)) {
      throw new ErroDeApi(
        () =>
          t(
            "Could not identify this submission attempt.",
            "Não foi possível identificar a tentativa de envio.",
            "No se pudo identificar este intento de envío.",
          ),
        400,
        "MISSING_IDEMPOTENCY_KEY",
      );
    }
    return request(path, requestSchema, {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: JSON.stringify(body),
    });
  }

  async function transition(input: AcaoReposicaoInput, action: "claim" | "dispatch" | "receive") {
    const { id, version, idempotencyKey, estimatedArrivalAt } = input;
    if (!versionField.safeParse(version).success) {
      throw new ErroDeApi(
        () =>
          t(
            "Refresh the list before continuing.",
            "Atualize a lista antes de continuar.",
            "Actualiza la lista antes de continuar.",
          ),
        400,
        "INVALID_INPUT",
      );
    }
    const path = `/replenishments/${encodeURIComponent(id)}/${action}`;
    if (action !== "dispatch") return send(path, { version }, idempotencyKey);

    const courierName = input.courierName?.trim();
    if (!courierName || !timestamp.safeParse(estimatedArrivalAt).success) {
      throw new ErroDeApi(
        () =>
          t(
            "Enter a courier and an estimated arrival time.",
            "Informe o entregador e a previsão de chegada.",
            "Indica el repartidor y la hora estimada de llegada.",
          ),
        400,
        "INVALID_INPUT",
      );
    }
    return send(path, { version, courierName, estimatedArrivalAt }, idempotencyKey);
  }

  return {
    async listarInsumos() {
      return list("/catalog/supplies", supply, requireLocationId());
    },

    async listarReposicoes(filter) {
      return list(
        "/replenishments",
        requestSchema,
        filter?.local !== undefined ? requireLocationId() : undefined,
      );
    },

    async criarReposicao(input) {
      return send(
        "/replenishments",
        {
          locationId: requireLocationId(),
          items: input.itens.map((i) => ({ productId: i.insumoId, quantity: i.quantidade })),
          priority: input.prioridade === "urgente" ? "URGENT" : "NORMAL",
          note: input.observacao.trim() || undefined,
        },
        input.idempotencyKey,
      );
    },

    async cancelarReposicao() {
      throw new ErroDeApi(
        () =>
          t(
            "Cancellation is not available yet.",
            "O cancelamento ainda não está disponível.",
            "La cancelación aún no está disponible.",
          ),
        400,
      );
    },
    assumirReposicao: (input) => transition(input, "claim"),
    despacharReposicao: (input) => transition(input, "dispatch"),
    confirmarRecebimento: (input) => transition(input, "receive"),
  };
}
