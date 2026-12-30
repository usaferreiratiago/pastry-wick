import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { wickProxy } from "@/lib/wick-proxy.server";

const web = "https://wick.example.test";
const nest = "http://127.0.0.1:3101";
const id = "a1b2c3d4-0000-4000-8000-000000001842";
const pedido = `/replenishments/${id}`;
const acesso = { email: "ana@example.test", password: "senha fictícia", tenantId: id };
const sessao = { accessToken: "jwt.exemplo.local", refreshToken: "descartar", expiresIn: 900 };
const cookie = "wick_session=" + sessao.accessToken;
const fetchNest = vi.fn<typeof fetch>();

function requisicao(caminho: string, method = "GET", dados?: object, origem = web) {
  return new Request(origem + "/api/v1" + caminho, {
    method,
    headers: {
      Cookie: `outro=privado; ${cookie}`,
      Authorization: "Bearer ignorar",
      Origin: origem,
      "Content-Type": "application/json",
      "Idempotency-Key": "tentativa-1",
      "X-Forwarded-Host": "ignorar",
    },
    body: dados ? JSON.stringify(dados) : null,
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchNest);
  fetchNest.mockImplementation(async () => Response.json({ ok: true }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchNest.mockReset();
});

describe("WICK-01 session proxy", () => {
  it("sets a restricted cookie and discards the refresh token, login headers and response body", async () => {
    fetchNest.mockResolvedValueOnce(
      Response.json(sessao, {
        headers: { "Set-Cookie": "estranho=1", "Access-Control-Allow-Origin": "*" },
      }),
    );
    const resposta = await wickProxy(requisicao("/auth/login", "POST", acesso), nest + "/api/v1/");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
    expect(resposta.headers.get("Set-Cookie")).toBe(
      `${cookie}; Path=/api/v1; HttpOnly; SameSite=Strict; Max-Age=900; Secure`,
    );
    expect(resposta.headers.get("Cache-Control")).toBe("no-store");
    expect(resposta.headers.has("Access-Control-Allow-Origin")).toBe(false);
    const [url, init] = fetchNest.mock.calls[0]!;
    expect(url).toBe(nest + "/api/v1/auth/login");
    expect(init).toMatchObject({
      method: "POST",
      redirect: "error",
      credentials: "omit",
      body: JSON.stringify(acesso),
    });
    expect(Object.fromEntries(new Headers(init?.headers))).toEqual({
      accept: "application/json",
      "content-type": "application/json",
    });
  });

  it("allows local HTTP and revokes the server session before clearing the cookie", async () => {
    const local = "http://localhost:5173";
    fetchNest.mockResolvedValueOnce(Response.json(sessao));
    const login = await wickProxy(requisicao("/auth/login", "POST", acesso, local), nest);
    expect(login.headers.get("Set-Cookie")).toContain("HttpOnly; SameSite=Strict");
    expect(login.headers.get("Set-Cookie")).not.toContain("Secure");
    const saida = await wickProxy(requisicao("/auth/logout", "POST", undefined, local), nest);
    expect(saida.headers.get("Set-Cookie")).toBe(
      "wick_session=; Path=/api/v1; HttpOnly; SameSite=Strict; Max-Age=0",
    );
    expect(await saida.json()).toEqual({ ok: true });
    expect(fetchNest).toHaveBeenCalledTimes(2);
    expect(fetchNest.mock.calls[1]?.[0]).toBe(nest + "/api/v1/auth/logout");
    expect(new Headers(fetchNest.mock.calls[1]?.[1]?.headers).get("Authorization")).toBe(
      "Bearer " + sessao.accessToken,
    );
  });

  it("requires the exact origin before forwarding writes or clearing the cookie", async () => {
    for (const caminho of ["/auth/login", "/auth/logout", "/replenishments", pedido + "/claim"]) {
      const entrada = requisicao(caminho, "POST", acesso);
      for (const origem of ["https://outro.example.test", "null", null]) {
        if (origem) entrada.headers.set("Origin", origem);
        else entrada.headers.delete("Origin");
        const resposta = await wickProxy(entrada, nest);
        expect(resposta.status).toBe(403);
        expect(resposta.headers.has("Set-Cookie")).toBe(false);
      }
    }
    expect(fetchNest).not.toHaveBeenCalled();
  });

  it("restricts HTTP methods, paths and upstream origins", async () => {
    for (const [method, caminho] of [
      ["POST", "/auth/refresh"],
      ["POST", "/auth/register"],
      ["GET", "/auth/login"],
      ["GET", "/catalog/products"],
      ["GET", "/replenishments/outro"],
      ["GET", pedido + "/claim"],
      ["POST", pedido + "/cancel"],
      ["POST", pedido + "/dispatch/extra"],
      ["DELETE", pedido],
      ["POST", "/replenishments/context"],
      ["POST", "/replenishments?extra=1"],
    ] as const) {
      expect((await wickProxy(requisicao(caminho, method), nest)).status).toBe(404);
    }
    for (const destino of [
      "invalido",
      web,
      "http://api.example.test",
      nest + "/outra",
      nest + "?url=outra",
    ]) {
      expect((await wickProxy(requisicao(pedido), destino)).status).toBe(503);
    }
    expect(fetchNest).not.toHaveBeenCalled();
  });

  it("rejects missing, malformed and duplicate cookies even with client authorization", async () => {
    for (const valor of [
      "",
      "outro=1",
      `${cookie}; ${cookie}`,
      "wick_session=incompleto com espaço",
    ]) {
      const entrada = requisicao(pedido);
      entrada.headers.set("Cookie", valor);
      expect((await wickProxy(entrada, nest)).status).toBe(401);
    }
    expect(fetchNest).not.toHaveBeenCalled();
  });

  it("validates login input and rejects malformed sessions", async () => {
    const invalidTenant = requisicao("/auth/login", "POST", {
      tenantId: "invalid",
      email: acesso.email,
      password: acesso.password,
    });
    expect((await wickProxy(invalidTenant, nest)).status).toBe(400);
    const tipoInvalido = requisicao("/auth/login", "POST", acesso);
    tipoInvalido.headers.set("Content-Type", "text/plain");
    expect((await wickProxy(tipoInvalido, nest)).status).toBe(415);
    expect(fetchNest).not.toHaveBeenCalled();
    fetchNest.mockResolvedValueOnce(
      Response.json({ ...sessao, accessToken: "teste; outro=valor" }),
    );
    const falha = await wickProxy(requisicao("/auth/login", "POST", acesso), nest);
    expect(falha.status).toBe(502);
    expect(falha.headers.has("Set-Cookie")).toBe(false);
    expect(await falha.json()).toEqual({ code: "SERVICE_UNAVAILABLE" });
  });

  it("scopes reads to the current request and preserves repeated filters", async () => {
    for (const caminho of [
      "/catalog/supplies?locationId=" + id,
      "/replenishments?status=REQUESTED&status=CLAIMED&limit=20",
      "/replenishments/context",
      pedido,
    ]) {
      const entrada = requisicao(caminho);
      entrada.headers.delete("Origin");
      const resposta = await wickProxy(entrada, nest);
      expect(resposta.status).toBe(200);
      const [url, init] = fetchNest.mock.calls.at(-1)!;
      expect(url).toBe(nest + "/api/v1" + caminho);
      expect(Object.fromEntries(new Headers(init?.headers))).toEqual({
        accept: "application/json",
        authorization: "Bearer " + sessao.accessToken,
      });
    }
    const outraPessoa = requisicao(pedido);
    outraPessoa.headers.set("Cookie", "wick_session=outra.sessao.local");
    await wickProxy(outraPessoa, nest);
    expect(new Headers(fetchNest.mock.calls.at(-1)?.[1]?.headers).get("Authorization")).toBe(
      "Bearer outra.sessao.local",
    );
  });

  it("forwards the original idempotency key and payload and preserves the Nest response", async () => {
    for (const caminho of [
      "/replenishments",
      pedido + "/claim",
      pedido + "/dispatch",
      pedido + "/receive",
    ]) {
      const status = caminho === "/replenishments" ? 201 : 200;
      fetchNest.mockResolvedValueOnce(Response.json({ id }, { status }));
      const resposta = await wickProxy(requisicao(caminho, "POST", { version: 2 }), nest);
      expect(resposta.status).toBe(status);
      expect(await resposta.json()).toEqual({ id });
      const [url, init] = fetchNest.mock.calls.at(-1)!;
      expect(url).toBe(nest + "/api/v1" + caminho);
      expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ version: 2 }) });
      expect(Object.fromEntries(new Headers(init?.headers))).toEqual({
        accept: "application/json",
        authorization: "Bearer " + sessao.accessToken,
        "content-type": "application/json",
        "idempotency-key": "tentativa-1",
      });
    }
  });

  it("preserves safe conflict details and prevents an old 401 from clearing a newer login", async () => {
    const conflito = { code: "VERSION_CONFLICT", currentVersion: 3, currentStatus: "DISPATCHED" };
    fetchNest.mockResolvedValueOnce(
      Response.json({ ...conflito, message: "interno" }, { status: 409 }),
    );
    const resposta = await wickProxy(requisicao(pedido + "/claim", "POST", { version: 1 }), nest);
    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toEqual(conflito);
    fetchNest.mockResolvedValueOnce(new Response("detalhe interno", { status: 401 }));
    const expirada = await wickProxy(requisicao(pedido), nest);
    expect(expirada.status).toBe(401);
    expect(await expirada.json()).toEqual({ code: "UNAUTHENTICATED" });
    expect(expirada.headers.has("Set-Cookie")).toBe(false);
  });

  it("aborts timed-out requests without retrying", async () => {
    vi.useFakeTimers();
    fetchNest.mockImplementationOnce(
      (_, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("tempo encerrado")));
        }),
    );
    const resposta = wickProxy(requisicao(pedido), nest);
    await vi.advanceTimersByTimeAsync(12_000);
    expect((await resposta).status).toBe(504);
    expect(fetchNest).toHaveBeenCalledTimes(1);
  });

  it("limits setup writes to scoped routes and rejects cross-origin changes", async () => {
    const path = "/setup/carts/" + id;
    expect((await wickProxy(requisicao(path, "PATCH", {}), nest)).ok).toBe(true);
    expect(
      (await wickProxy(requisicao("/setup/carts/" + id + "/code", "POST", {}), nest)).status,
    ).toBe(404);
    expect(
      (
        await wickProxy(
          requisicao("/setup/members/" + id + "/code", "POST", { purpose: "recovery" }),
          nest,
        )
      ).ok,
    ).toBe(true);
    const foreign = requisicao(path, "PATCH", {});
    foreign.headers.set("Origin", "https://other.example.test");
    expect((await wickProxy(foreign, nest)).status).toBe(403);
    expect(fetchNest).toHaveBeenCalledTimes(2);
  });
  it("never forwards another session to code validation and never returns login tokens", async () => {
    const code = { tenantId: id, email: acesso.email, purpose: "recovery", code: "019821" };
    await wickProxy(requisicao("/auth/verify-code", "POST", code), nest);
    expect(new Headers(fetchNest.mock.calls[0]?.[1]?.headers).has("Authorization")).toBe(false);
    fetchNest.mockResolvedValueOnce(Response.json(sessao));
    const result = await wickProxy(
      requisicao("/auth/reset-password", "POST", { ...code, password: acesso.password }),
      nest,
    );
    expect(result.headers.get("Set-Cookie")).toContain("HttpOnly");
    expect(await result.json()).toEqual({ ok: true });
  });
  it("clears an expired session and reports an unavailable logout service", async () => {
    fetchNest.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect(
      (await wickProxy(requisicao("/auth/logout", "POST"), nest)).headers.get("Set-Cookie"),
    ).toContain("Max-Age=0");
    fetchNest.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect((await wickProxy(requisicao("/auth/logout", "POST"), nest)).status).toBe(503);
  });
});
