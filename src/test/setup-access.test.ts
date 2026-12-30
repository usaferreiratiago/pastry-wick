import { packaging } from "@/lib/reposicao/presentation";
import { setLocale } from "@/lib/i18n";
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDemoSetup, demoCode, demoPassword } from "@/lib/api/demo-setup";
import { remoteSetup } from "@/lib/api/setup";
import { criarMemoriaApi } from "@/lib/api/memory";

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setLocale("pt-BR");
});

describe("Example access and cart setup", () => {
  it("renders sized, counted and custom packages in the selected language", () => {
    setLocale("en");
    expect(packaging("saco de 5 kg")).toBe("5 kg bag");
    expect(packaging("box de 12 jars")).toBe("Box · 12 jars");
    expect(packaging("Travel case de 1 set")).toBe("Travel case · 1 set");
    setLocale("es");
    expect(packaging("box de 5 kg")).toBe("Caja de 5 kg");
    setLocale("pt-BR");
    expect(packaging("box de 5 kg")).toBe("Caixa de 5 kg");
  });

  it("redeems an invitation once and requires a fresh code for recovery", async () => {
    const demo = createDemoSetup();
    const email = "julia@example.test";
    expect(await demo.login(email, demoPassword)).toBeNull();
    expect(demo.hasSampleCode(email, "activation")).toBe(true);
    expect(demo.check(email, demoCode, "recovery")).toBe(false);
    expect(await demo.reset(email, demoCode, "activation", "first-pass")).toBe("operador");
    expect(demo.hasSampleCode(email, "activation")).toBe(false);
    expect(await demo.reset(email, demoCode, "activation", "reuse-pass")).toBeNull();
    expect(demo.session("operador").locations).toHaveLength(1);
    const { code } = await demo.setup.issueCode("julia", "recovery");
    expect(await demo.reset(email, code, "recovery", "second-pass")).toBe("operador");
    expect(await demo.login(email, "first-pass")).toBeNull();
    expect(await demo.login(email, "second-pass")).toBe("operador");
    expect(demo.check(email, code, "recovery")).toBe(false);
  });

  it("stops suggesting a sample code after five failures or fifteen minutes", () => {
    vi.useFakeTimers();
    const demo = createDemoSetup();
    const email = "julia@example.test";
    for (let i = 0; i < 5; i++) expect(demo.check(email, "000000", "activation")).toBe(false);
    expect(demo.hasSampleCode(email, "activation")).toBe(false);
    expect(demo.check(email, demoCode, "activation")).toBe(false);
    vi.advanceTimersByTime(900000);
    expect(demo.hasSampleCode("lucas@example.test", "recovery")).toBe(false);
    expect(demo.check("lucas@example.test", demoCode, "recovery")).toBe(false);
  });

  it("filters authorized carts after reassigning a member and disabling a cart", async () => {
    const demo = createDemoSetup();
    const { carts, members } = await demo.setup.read();
    expect(demo.session("operador").locations).toHaveLength(2);
    expect(demo.choose("008")).toBe(false);
    expect(demo.choose("016")).toBe(true);
    expect(demo.session("operador").locationId).toBe("016");
    const member = members.find((m) => m.id === "lucas")!;
    await demo.setup.saveMember({ ...member, locationIds: ["024"] });
    expect(demo.choose("016")).toBe(false);
    expect(demo.session("operador").locationId).toBe("024");
    await demo.setup.saveCart({ ...carts.find((c) => c.id === "024")!, active: false });
    expect(demo.session("operador")).toMatchObject({ locations: [], locationId: null });
    expect(demo.choose("024")).toBe(false);
    await demo.setup.saveMember({ ...member, locationIds: [], status: "SUSPENDED" });
    expect(demo.active("operador")).toBe(false);
    expect(await demo.login(member.email, demoPassword)).toBeNull();
  });

  it("uses the current limits for new requests and preserves earlier packages", async () => {
    const demo = createDemoSetup();
    const api = criarMemoriaApi({ catalog: demo.catalog, cart: demo.cart });
    const supply = await demo.setup.saveSupply({
      name: "Berries",
      packaging: "box",
      content: "5 kg",
      minQuantity: 2,
      maxQuantity: 4,
      active: true,
    });
    const order = (quantity: number) =>
      api.criarReposicao({
        local: demo.session("operador").local,
        solicitante: "Lucas",
        prioridade: "normal",
        observacao: "",
        itens: [{ insumoId: supply.id, quantidade: quantity }],
      });
    await expect(order(1)).rejects.toMatchObject({ status: 400 });
    await expect(order(5)).rejects.toMatchObject({ status: 400 });
    const receipt = await order(2);
    await demo.setup.saveSupply({ ...supply, content: "7 kg", active: false });
    await expect(order(2)).rejects.toMatchObject({ status: 400 });
    expect(
      (await api.listarReposicoes()).find((r) => r.id === receipt.id)?.itens[0]?.unidadeMedida,
    ).toBe("box de 5 kg");
  });
});

describe("Setup transport", () => {
  it("omits client identifiers and status on invitation and updates only the intended membership", async () => {
    const data = await createDemoSetup().setup.read();
    const member = data.members[1]!;
    const send = vi.fn(async () => Response.json(member));
    vi.stubGlobal("fetch", send);
    const { id, ...invite } = member;
    await remoteSetup.saveMember(invite);
    await remoteSetup.saveMember(member);
    const { fullName, email, role, locationIds, status } = member;
    expect(send).toHaveBeenNthCalledWith(
      1,
      "/api/v1/setup/members",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ fullName, email, role, locationIds }),
      }),
    );
    expect(send).toHaveBeenNthCalledWith(
      2,
      "/api/v1/setup/members/" + id,
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ fullName, email, role, locationIds, status }),
      }),
    );
  });

  it("rejects invalid codes from the server and passes through conflicts without retrying", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ code: "1", expiresAt: "never" }))
      .mockResolvedValueOnce(new Response(null, { status: 409 }));
    vi.stubGlobal("fetch", send);
    await expect(remoteSetup.issueCode("a", "activation")).rejects.toMatchObject({ status: 0 });
    await expect(remoteSetup.issueCode("a", "activation")).rejects.toMatchObject({ status: 409 });
    expect(send).toHaveBeenCalledTimes(2);
  });
});
