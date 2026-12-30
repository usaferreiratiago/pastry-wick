import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Access, SessionControls } from "@/components/wick/access";
import { useInsumos, useReposicoes } from "@/hooks/use-reposicoes";
import { setLocale } from "@/lib/i18n";
import { activeSession, clearSession, readSession, sessionQueryKey } from "@/lib/sessao";

vi.mock("@/lib/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api")>();
  const { criarHttpApi } = await import("@/lib/api/http");
  return {
    ...original,
    usandoExemploLocal: false,
    api: criarHttpApi({
      baseUrl: "/api/v1",
      getLocationId: () => activeSession()?.locationId ?? null,
    }),
  };
});

const operator = {
  userId: "operator-1",
  tenantId: "tenant-1",
  fullName: "Lucas",
  tenantName: "Wick",
  profile: "operador",
  locationId: "cart-1",
  locationName: "Cart 024",
  locationAddress: null,
};
const fetchApi = vi.fn<typeof fetch>();
let current: typeof operator | null;

function Cart() {
  const supplies = useInsumos();
  useReposicoes({ local: operator.locationName });
  return (
    <>
      <input aria-label="Draft" />
      <span>{supplies.data?.[0]?.nome}</span>
      <SessionControls />
    </>
  );
}

function mount() {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <Access profile="operador">
        {(session) => (
          <>
            <h1>{session.nome}</h1>
            <Cart />
          </>
        )}
      </Access>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  setLocale("en");
  current = operator;
  vi.stubEnv("VITE_TENANT_ID", "");
  vi.stubGlobal("fetch", fetchApi);
  fetchApi.mockImplementation(async (input) => {
    const url = new URL(String(input), "http://localhost");
    if (url.pathname.endsWith("/login")) {
      current = operator;
      return Response.json({ ok: true });
    }
    if (url.pathname.endsWith("/logout")) {
      current = null;
      return Response.json({ ok: true });
    }
    if (!current) return Response.json({ code: "UNAUTHENTICATED" }, { status: 401 });
    if (url.pathname.endsWith("/context")) return Response.json(current);
    const items = url.pathname.endsWith("/supplies")
      ? [
          {
            productId: "supply",
            name: "Supply for " + url.searchParams.get("locationId"),
            unit: "bag",
          },
        ]
      : [];
    return Response.json({ items, page: 1, limit: 100, total: items.length });
  });
});

afterEach(() => {
  clearSession();
  setLocale("pt-BR");
  fetchApi.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("session boundaries", () => {
  it("loads the assigned cart after login and clears private data on logout", async () => {
    current = null;
    const client = mount();
    fireEvent.change(await screen.findByLabelText("Organization ID"), {
      target: { value: " tenant-1 " },
    });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lucas@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test input" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Supply for cart-1")).toBeVisible();
    const login = fetchApi.mock.calls.find(([url]) => String(url).endsWith("/login"));
    expect(JSON.parse(String(login?.[1]?.body))).toMatchObject({ tenantId: "tenant-1" });
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirm sign out" }));
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeVisible();
    expect(activeSession()).toBeNull();
    expect(
      client
        .getQueryCache()
        .getAll()
        .map((q) => q.queryKey),
    ).toEqual([sessionQueryKey]);
  });

  it("returns to login and clears cached supplies when polling detects expiry", async () => {
    const client = mount();
    await screen.findByText("Supply for cart-1");
    current = null;
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["reposicoes"] });
    });
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeVisible();
    expect(client.getQueriesData({ queryKey: ["insumos"] })).toHaveLength(0);
    expect(activeSession()).toBeNull();
  });

  it("isolates drafts and query data across users and carts with the same display name", async () => {
    const client = mount();
    await screen.findByText("Supply for cart-1");
    const previous = client.getQueryCache().findAll({ queryKey: ["insumos"] })[0]?.queryKey;
    fireEvent.change(screen.getByLabelText("Draft"), { target: { value: "private note" } });
    current = {
      ...operator,
      tenantId: "tenant-2",
      userId: "operator-2",
      locationId: "cart-2",
      fullName: "Joana",
    };
    await act(async () => {
      await client.invalidateQueries({ queryKey: sessionQueryKey });
    });
    expect(await screen.findByText("Supply for cart-2")).toBeVisible();
    expect(screen.queryByText("Lucas")).toBeNull();
    expect(screen.getByLabelText("Draft")).toHaveValue("");
    expect(client.getQueryData(previous!)).toBeUndefined();
    current = null;
    fireEvent(window, new StorageEvent("storage", { key: "wick.session.change" }));
    await waitFor(() => expect(activeSession()).toBeNull());
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeVisible();
  });

  it("keeps an unassigned operator out of private queries until the new grant is confirmed", async () => {
    const empty = { ...operator, locationId: null, locationName: null, locations: [] };
    fetchApi.mockResolvedValueOnce(Response.json(empty));
    const client = mount();
    await screen.findByText("No cart assigned");
    expect(client.getQueriesData({ queryKey: ["insumos"] })).toHaveLength(0);
    expect(client.getQueriesData({ queryKey: ["reposicoes"] })).toHaveLength(0);
    const locations = [{ id: "cart-1", name: "Cart 024", address: null }];
    fetchApi.mockResolvedValueOnce(Response.json({ ...empty, locations }));
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    fireEvent.click(await screen.findByRole("button", { name: /024/ }));
    expect(screen.queryByLabelText("Draft")).toBeNull();
    fetchApi
      .mockResolvedValueOnce(Response.json({ ok: true }))
      .mockResolvedValueOnce(Response.json({ ...operator, locations }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm cart" }));
    expect(await screen.findByText("Supply for cart-1")).toBeVisible();
    expect(fetchApi).toHaveBeenCalledWith(
      "/api/v1/auth/location",
      expect.objectContaining({ body: JSON.stringify({ locationId: "cart-1" }) }),
    );
  });

  it("discards a late context response after logout", async () => {
    const pending = readSession(new AbortController().signal);
    clearSession();
    await expect(pending).resolves.toBeNull();
    expect(activeSession()).toBeNull();
  });

  it("keeps a valid session after a denied action and reports a failed logout", async () => {
    const client = mount();
    await screen.findByText("Supply for cart-1");
    fetchApi.mockResolvedValueOnce(Response.json({ code: "FORBIDDEN" }, { status: 403 }));
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["reposicoes"] });
    });
    expect(activeSession()?.userId).toBe(operator.userId);
    fetchApi.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirm sign out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not sign out.");
    expect(activeSession()?.userId).toBe(operator.userId);
    expect(screen.getByRole("button", { name: "Confirm sign out" })).toBeEnabled();
  });

  it("relocalizes a failed sign-in without sending credentials again", async () => {
    current = null;
    mount();
    fireEvent.change(await screen.findByLabelText("Organization ID"), {
      target: { value: "tenant-1" },
    });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lucas@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "invalid" } });
    fetchApi.mockResolvedValueOnce(new Response(null, { status: 401 }));
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Check your email");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "es" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Verifica el correo");
    expect(fetchApi.mock.calls.filter(([url]) => String(url).endsWith("/login"))).toHaveLength(1);
    expect(activeSession()).toBeNull();
  });
});
