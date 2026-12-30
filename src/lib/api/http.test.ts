import { afterEach, describe, expect, it, vi } from "vitest";

import { getLocale, setLocale } from "@/lib/i18n";

import { ErroDeApi } from "./client";
import { criarHttpApi } from "./http";
import { criarMemoriaApi } from "./memory";
import { translateSeedNote } from "./seed";
import type { NovaReposicaoInput } from "./types";

const baseUrl = "https://wick.test/api/v1";
const locationId = "a1b2c3d4-0000-4000-8000-000000000024";
const local = "Carrinho 024 · MASP";
const obterToken = () => "token-de-teste";
const api = criarHttpApi({ baseUrl: baseUrl + "/", obterToken, getLocationId: () => locationId });
const action = { id: "rep/001", por: "Ana Souza", version: 1, idempotencyKey: "assumir-1842" };
const delivery = { courierName: "Bruno", estimatedArrivalAt: "2026-12-30T17:50:00Z" };
const ice = {
  productId: "a1b2c3d4-0000-4000-8000-000000000009",
  name: "Gelo",
  unit: "saco de 5 kg",
};
const lucas = { id: "operador", name: "Lucas Alves" };
const ana = { id: "central", name: "Ana Souza" };
const newRequest = {
  local,
  solicitante: lucas.name,
  prioridade: "urgente",
  observacao: "O gelo acabou.",
  itens: [{ insumoId: ice.productId, quantidade: 2 }],
  idempotencyKey: "pedir-gelo",
} satisfies NovaReposicaoInput;

function response(version: number) {
  const history = [
    { status: "REQUESTED", version: 1, actor: lucas, at: "2026-12-30T17:32:00Z" },
    { status: "CLAIMED", version: 2, actor: ana, at: "2026-12-30T17:34:00Z" },
    { status: "DISPATCHED", version: 3, actor: ana, at: "2026-12-30T17:38:00Z" },
    { status: "RECEIVED", version: 4, actor: lucas, at: "2026-12-30T17:46:00Z" },
  ].slice(0, version);
  return {
    id: action.id,
    code: "REP-1842",
    locationId,
    locationName: local,
    locationAddress: "Av. Paulista, 1578",
    items: [{ ...ice, quantity: 2 }],
    priority: "URGENT",
    note: newRequest.observacao,
    status: history.at(-1)?.status,
    version,
    requestedBy: lucas,
    claimedBy: version > 1 ? ana : null,
    courierName: version > 2 ? delivery.courierName : null,
    estimatedArrivalAt: version > 2 ? delivery.estimatedArrivalAt : null,
    createdAt: history[0]?.at,
    updatedAt: history.at(-1)?.at,
    history,
  };
}

function pageResult(items: unknown[], page = 1, total = items.length, limit = 100) {
  return Response.json({ page, limit, items, total });
}

function mockFetch() {
  const send = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", send);
  return send;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Wick HTTP adapter", () => {
  it("updates existing errors and demo notes when the user switches language", async () => {
    const previous = getLocale();
    const demo = criarMemoriaApi();
    mockFetch().mockResolvedValueOnce(
      Response.json({ code: "SUPPLY_UNAVAILABLE" }, { status: 409 }),
    );
    const remoteError = await api.criarReposicao(newRequest).catch((error: unknown) => error);
    const localError = await demo.assumirReposicao(action).catch((error: unknown) => error);
    try {
      for (const [locale, unavailable, missing, note] of [
        ["pt-BR", "Revise os itens", "Reposição não encontrada.", "O gelo acabou."],
        ["en", "Review the items", "Request not found.", "We’re out of ice."],
        ["es", "Revisa los artículos", "No se encontró la solicitud.", "Se acabó el hielo."],
      ] as const) {
        setLocale(locale);
        expect(remoteError).toMatchObject({ message: expect.stringContaining(unavailable) });
        expect(localError).toMatchObject({ message: missing });
        expect(translateSeedNote(newRequest.observacao)).toBe(note);
        expect(translateSeedNote("Custom order note")).toBe("Custom order note");
        expect(translateSeedNote("")).toBe("");
      }
    } finally {
      setLocale(previous);
    }
  });

  it("paginates supplies and requests by session location without sending its display name", async () => {
    const massa = { productId: "massa", name: "Massa", unit: "rolo" };
    const send = mockFetch()
      .mockResolvedValueOnce(pageResult([ice], 1, 2, 1))
      .mockResolvedValueOnce(pageResult([massa], 2, 2, 1))
      .mockResolvedValueOnce(pageResult([response(1)], 1, 2, 1))
      .mockResolvedValueOnce(
        pageResult([{ ...response(4), id: "outro", code: "REP-1838" }], 2, 2, 1),
      );

    await expect(api.listarInsumos()).resolves.toEqual([
      { id: ice.productId, nome: "Gelo", unidadeMedida: ice.unit },
      { id: "massa", nome: "Massa", unidadeMedida: "rolo" },
    ]);
    const lista = await api.listarReposicoes({ local: "Nome exibido" });
    expect(lista.map((r) => r.codigo)).toEqual(["REP-1842", "REP-1838"]);
    expect(send.mock.calls.map(([url]) => url)).toEqual([
      `${baseUrl}/catalog/supplies?locationId=${locationId}&page=1&limit=100`,
      `${baseUrl}/catalog/supplies?locationId=${locationId}&page=2&limit=100`,
      `${baseUrl}/replenishments?locationId=${locationId}&page=1&limit=100`,
      `${baseUrl}/replenishments?locationId=${locationId}&page=2&limit=100`,
    ]);
    for (const [, init] of send.mock.calls) {
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer token-de-teste");
    }
  });

  it("loads the full dispatch queue with sorted history in a single query per page", async () => {
    const central = criarHttpApi({ baseUrl: "https://wick.test", obterToken });
    const dto = response(4);
    const send = mockFetch().mockResolvedValueOnce(
      pageResult([{ ...dto, history: dto.history.reverse() }]),
    );
    const [registro] = await central.listarReposicoes();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toBe(baseUrl + "/replenishments?page=1&limit=100");
    expect(registro).toEqual({
      id: action.id,
      codigo: "REP-1842",
      locationId,
      local,
      locationAddress: "Av. Paulista, 1578",
      solicitante: lucas.name,
      prioridade: "urgente",
      observacao: newRequest.observacao,
      itens: [{ insumoId: ice.productId, nome: ice.name, unidadeMedida: ice.unit, quantidade: 2 }],
      status: "recebida",
      version: 4,
      responsavel: ana.name,
      responsavelId: ana.id,
      ...delivery,
      historico: [
        { status: "solicitada", por: lucas.name, em: "2026-12-30T17:32:00Z" },
        { status: "assumida", por: ana.name, em: "2026-12-30T17:34:00Z" },
        { status: "despachada", por: ana.name, em: "2026-12-30T17:38:00Z" },
        { status: "recebida", por: lucas.name, em: "2026-12-30T17:46:00Z" },
      ],
      criadaEm: dto.createdAt,
      atualizadaEm: dto.updatedAt,
    });
  });

  it("sends only contract fields, the observed version and intent key on every POST", async () => {
    const send = mockFetch();
    for (const version of [1, 2, 3, 4])
      send.mockResolvedValueOnce(
        Response.json(response(version), { status: version === 1 ? 201 : 200 }),
      );
    await expect(api.criarReposicao(newRequest)).resolves.toMatchObject({
      status: "solicitada",
      version: 1,
      responsavel: null,
    });
    await expect(api.assumirReposicao(action)).resolves.toMatchObject({
      status: "assumida",
      version: 2,
    });
    await expect(
      api.despacharReposicao({ ...action, version: 2, idempotencyKey: "despachar", ...delivery }),
    ).resolves.toMatchObject({ status: "despachada", version: 3, ...delivery });
    await expect(
      api.confirmarRecebimento({
        ...action,
        version: 3,
        idempotencyKey: "receber",
        por: lucas.name,
      }),
    ).resolves.toMatchObject({ status: "recebida", version: 4 });
    expect(
      send.mock.calls.map(([url, init]) => {
        const headers = new Headers(init?.headers);
        expect(headers.get("Content-Type")).toBe("application/json");
        expect(headers.get("Authorization")).toBe("Bearer token-de-teste");
        expect(init?.method).toBe("POST");
        return [url, headers.get("Idempotency-Key"), JSON.parse(String(init?.body))];
      }),
    ).toEqual([
      [
        baseUrl + "/replenishments",
        newRequest.idempotencyKey,
        {
          locationId,
          items: [{ productId: ice.productId, quantity: 2 }],
          priority: "URGENT",
          note: newRequest.observacao,
        },
      ],
      [baseUrl + "/replenishments/rep%2F001/claim", action.idempotencyKey, { version: 1 }],
      [baseUrl + "/replenishments/rep%2F001/dispatch", "despachar", { version: 2, ...delivery }],
      [baseUrl + "/replenishments/rep%2F001/receive", "receber", { version: 3 }],
    ]);
  });

  it("blocks writes without a key, version, ETA or session and disables integrated cancellation", async () => {
    const send = mockFetch();
    await expect(criarHttpApi({ baseUrl }).listarReposicoes()).rejects.toMatchObject({
      status: 401,
    });
    const semPonto = criarHttpApi({ baseUrl, obterToken });
    await expect(semPonto.listarInsumos()).rejects.toMatchObject({ status: 400 });
    await expect(semPonto.listarReposicoes({ local })).rejects.toMatchObject({ status: 400 });
    await expect(semPonto.criarReposicao(newRequest)).rejects.toMatchObject({ status: 400 });
    await expect(api.criarReposicao({ ...newRequest, idempotencyKey: "" })).rejects.toMatchObject({
      code: "MISSING_IDEMPOTENCY_KEY",
    });
    await expect(api.assumirReposicao({ ...action, version: 0 })).rejects.toMatchObject({
      status: 400,
    });
    await expect(api.despacharReposicao(action)).rejects.toMatchObject({ status: 400 });
    await expect(api.cancelarReposicao(action)).rejects.toThrow(
      "O cancelamento ainda não está disponível.",
    );
    expect(send).not.toHaveBeenCalled();
  });

  it("prevents mixed pages when the session changes mid-read", async () => {
    let token = "primeira";
    const cliente = criarHttpApi({ baseUrl, obterToken: () => token });
    const send = mockFetch().mockImplementationOnce(async () => {
      token = "segunda";
      return pageResult([response(1)], 1, 2, 1);
    });
    await expect(cliente.listarReposicoes()).rejects.toMatchObject({ status: 401 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("asks the user to check the claimant after a competing claim", async () => {
    mockFetch().mockResolvedValueOnce(
      Response.json({ code: "VERSION_CONFLICT", message: "detalhes internos" }, { status: 409 }),
    );
    await expect(api.assumirReposicao(action)).rejects.toMatchObject({
      status: 409,
      code: "VERSION_CONFLICT",
      message: expect.stringContaining("quem assumiu"),
    });
  });

  it("retries only on explicit action and keeps the original payload and key", async () => {
    const send = mockFetch()
      .mockRejectedValueOnce(new TypeError("resposta perdida"))
      .mockResolvedValueOnce(Response.json(response(1), { status: 201 }));
    await expect(api.criarReposicao(newRequest)).rejects.toMatchObject({ kind: "network" });
    expect(send).toHaveBeenCalledTimes(1);
    await expect(api.criarReposicao(newRequest)).resolves.toMatchObject({ codigo: "REP-1842" });
    expect(send).toHaveBeenCalledTimes(2);
    const chaves = send.mock.calls.map(([, init]) =>
      new Headers(init?.headers).get("Idempotency-Key"),
    );
    expect(chaves).toEqual([newRequest.idempotencyKey, newRequest.idempotencyKey]);
    expect(send.mock.calls[1]?.[1]?.body).toEqual(send.mock.calls[0]?.[1]?.body);
  });

  it("rejects a malformed page instead of showing a partial queue", async () => {
    mockFetch()
      .mockResolvedValueOnce(pageResult([response(1)], 1, 2, 1))
      .mockResolvedValueOnce(pageResult([{ ...response(3), history: [] }], 2, 2, 1));
    await expect(api.listarReposicoes()).rejects.toMatchObject({ status: 200, kind: "server" });
  });

  it("localizes a catalog conflict without exposing internal details", async () => {
    mockFetch().mockResolvedValueOnce(
      Response.json({ code: "SUPPLY_UNAVAILABLE", message: "detalhes internos" }, { status: 409 }),
    );
    await expect(api.criarReposicao(newRequest)).rejects.toMatchObject({
      status: 409,
      code: "SUPPLY_UNAVAILABLE",
      message: expect.stringContaining("Revise os itens"),
    });
  });

  it.each([
    [400, "invalid"],
    [401, "unauthorized"],
    [403, "forbidden"],
    [404, "notFound"],
    [409, "conflict"],
    [422, "invalid"],
    [429, "server"],
    [500, "server"],
    [503, "server"],
  ] as const)(
    "classifies HTTP %i without exposing internal messages or repeating the POST",
    async (status, kind) => {
      const message = status === 422 ? ["detalhes internos"] : "detalhes internos";
      const send = mockFetch().mockResolvedValueOnce(Response.json({ message }, { status }));
      await expect(api.assumirReposicao(action)).rejects.toMatchObject({
        name: "ErroDeApi",
        kind,
        status,
        message: expect.not.stringContaining("detalhes internos"),
      });
      expect(send).toHaveBeenCalledTimes(1);
    },
  );

  it("preserves the local demo message and conflict status", () => {
    expect(new ErroDeApi("Esta reposição já foi solicitada.", 409)).toMatchObject({
      message: "Esta reposição já foi solicitada.",
      status: 409,
      kind: "conflict",
    });
  });

  it.each(["", "<html>erro interno</html>", "null", '[{"message":"erro interno"}]'])(
    "rejects a successful response outside the contract (%s)",
    async (body) => {
      mockFetch().mockResolvedValueOnce(new Response(body));
      await expect(api.listarInsumos()).rejects.toMatchObject({
        name: "ErroDeApi",
        kind: "server",
        status: 200,
        message: expect.not.stringContaining("erro interno"),
      });
    },
  );

  it("handles network failure without exposing details or repeating the request", async () => {
    const send = mockFetch().mockRejectedValueOnce(new TypeError("detalhes da rede"));
    await expect(api.despacharReposicao({ ...action, ...delivery })).rejects.toMatchObject({
      kind: "network",
      status: null,
      message: "Não foi possível falar com o servidor. Verifique a conexão.",
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("aborts an unresponsive operation after 15 seconds", async () => {
    vi.useFakeTimers();
    const send = mockFetch().mockImplementation(
      (_, init) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("timeout")));
        }),
    );
    const retorno = expect(api.assumirReposicao(action)).rejects.toMatchObject({ kind: "network" });
    await vi.advanceTimersByTimeAsync(15_000);
    expect(send.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    await retorno;
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("WICK-01 demo", () => {
  it("starts with the seeded request, preserves the ETA and limits dispatch to the claimant", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-30T17:44:00Z"));
    const demo = criarMemoriaApi();
    const pedidos = await demo.listarReposicoes({ local });
    const abertos = pedidos.filter((r) => r.status !== "recebida");
    expect(abertos).toHaveLength(1);
    expect(abertos[0]).toMatchObject({
      codigo: "REP-1842",
      version: 1,
      local,
      locationAddress: "Av. Paulista, 1578",
      solicitante: lucas.name,
      prioridade: "urgente",
      observacao: newRequest.observacao,
      itens: [{ nome: "Gelo", quantidade: 2, unidadeMedida: "saco de 5 kg" }],
    });
    const [aberto] = abertos;
    if (!aberto) throw new Error("Pedido de referência ausente.");
    const id = aberto.id;
    await demo.assumirReposicao({ ...action, id });
    await expect(
      demo.assumirReposicao({ ...action, id, por: "Outra pessoa" }),
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining(ana.name),
    });
    const despacho = { id, por: ana.name, ...delivery, version: 2 };
    await expect(
      demo.despacharReposicao({ ...despacho, por: "Outra pessoa" }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(demo.despacharReposicao({ ...despacho, version: 1 })).rejects.toMatchObject({
      code: "VERSION_CONFLICT",
    });
    await expect(
      demo.despacharReposicao({ ...despacho, estimatedArrivalAt: "2026-12-30T17:30:00Z" }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(demo.despacharReposicao(despacho)).resolves.toMatchObject({
      version: 3,
      ...delivery,
    });
    await expect(
      demo.confirmarRecebimento({ id, por: lucas.name, version: 3 }),
    ).resolves.toMatchObject({
      version: 4,
      status: "recebida",
      ...delivery,
    });
    await expect(
      demo.criarReposicao({ ...newRequest, itens: [{ insumoId: "ins-gelo", quantidade: 2 }] }),
    ).resolves.toMatchObject({
      codigo: "REP-1843",
      version: 1,
      locationAddress: "Av. Paulista, 1578",
    });
  });
});
