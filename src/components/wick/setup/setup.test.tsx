import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDemoSetup, demoSetup } from "@/lib/api/demo-setup";
import { setLocale } from "@/lib/i18n";
import { Central } from "../central";
import type { SetupSection } from "./model";

vi.mock("@/components/wick/access", () => ({ SessionControls: () => null }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));

afterEach(() => {
  vi.restoreAllMocks();
  setLocale("pt-BR");
});

function open(initialSetup: SetupSection, manager = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const demo = createDemoSetup();
  const read = vi.spyOn(demoSetup, "read").mockImplementation(demo.setup.read);
  const saveCart = vi.spyOn(demoSetup, "saveCart").mockImplementation(demo.setup.saveCart);
  const saveSupply = vi.spyOn(demoSetup, "saveSupply").mockImplementation(demo.setup.saveSupply);
  const saveMember = vi.spyOn(demoSetup, "saveMember").mockImplementation(demo.setup.saveMember);
  const issueCode = vi.spyOn(demoSetup, "issueCode").mockImplementation(demo.setup.issueCode);
  const session = { ...demo.session("central"), canManageSetup: manager };
  render(
    <QueryClientProvider client={client}>
      <Central session={session} initialSetup={initialSetup} />
    </QueryClientProvider>,
  );
  return { demo, read, saveCart, saveSupply, saveMember, issueCode };
}
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const click = async (name: string | RegExp) => fireEvent.click(await button(name));
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("Dispatch setup", () => {
  it("keeps setup data and navigation out of dispatcher sessions", async () => {
    const { read } = open("team", false);
    expect(await button("Reposições")).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Cadastros" })).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });

  it("keeps the address after a duplicate cart number, then assigns the new location", async () => {
    setLocale("en");
    const { saveCart } = open("overview");
    await click(/Register a cart/);
    await screen.findByLabelText("Cart number");
    change("Cart number", "024");
    change("Location name", " North Park ");
    change("Street", "Ocean Avenue");
    change("Number", "12");
    change("District", "City Center");
    change("City and state", "Portland, ME");
    await click("Register cart");
    expect(await screen.findByRole("alert")).toHaveTextContent("conflicts");
    expect(screen.getByLabelText("Street")).toHaveValue("Ocean Avenue");
    change("Cart number", "A-20");
    await click("Register cart");
    expect(await screen.findByText("Cart registered")).toBeVisible();
    expect(saveCart.mock.calls[1]?.[0]).toMatchObject({ code: "A-20", name: "North Park" });
    await click("Assign an operator");
    expect(screen.getByRole("checkbox", { name: "A-20 · North Park" })).toBeChecked();
  });

  it("keeps carts with open requests active", async () => {
    setLocale("en");
    const { saveCart } = open("carts");
    await screen.findAllByText(/#\d+/);
    await click("View cart");
    await click("Edit cart");
    fireEvent.click(await screen.findByRole("switch"));
    await click("Save changes");
    expect(await screen.findByRole("alert")).toHaveTextContent("Finish open requests");
    expect(saveCart).not.toHaveBeenCalled();
  });

  it("enforces order limits and removes a disabled supply from the operator catalog", async () => {
    setLocale("es");
    const { demo, saveSupply } = open("supplies");
    const first = demo.catalog()[0]!;
    await click("Editar insumo");
    change("Mínimo", "4");
    change("Máximo", "2");
    await click("Guardar cambios");
    expect(screen.getByRole("alert")).toHaveTextContent("máximo");
    expect(saveSupply).not.toHaveBeenCalled();
    change("Máximo", "5");
    fireEvent.click(screen.getByRole("switch"));
    await click("Guardar cambios");
    expect(await screen.findByText("Insumo guardado")).toBeVisible();
    expect(saveSupply.mock.calls[0]?.[0]).toMatchObject({
      id: first.id,
      active: false,
      minQuantity: 4,
      maxQuantity: 5,
    });
    expect(demo.catalog().find((s) => s.id === first.id)).toBeUndefined();
  });

  it("retries only code issuance after a multi-cart invitation and clears the receipt on return", async () => {
    setLocale("en");
    const { demo, saveMember, issueCode } = open("team");
    issueCode.mockRejectedValueOnce(new Error("Offline"));
    await click("Create access");
    change("Full name", "Sam White");
    change("Account email", "sam@example.test");
    fireEvent.click(screen.getByLabelText(/024 · MASP/));
    fireEvent.click(screen.getByLabelText(/016 · Trianon/));
    await click("Create access");
    expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
    await click("Generate a new code");
    expect(await screen.findByText("Activation code ready")).toBeVisible();
    expect(saveMember).toHaveBeenCalledTimes(1);
    expect(saveMember.mock.calls[0]?.[0]).toMatchObject({
      status: "INVITED",
      locationIds: ["024", "016"],
    });
    expect(issueCode).toHaveBeenCalledTimes(2);
    const code = screen.getByText(/^\d{6}$/).textContent!;
    expect(demo.check("sam@example.test", code, "activation")).toBe(true);
    await click("Back to team");
    expect(screen.queryByText(code)).toBeNull();
    expect(await button(/Sam White/)).toHaveTextContent("Pending");
  });

  it("protects self access, issues recovery codes for active members and revokes access", async () => {
    const { demo } = open("team");
    await click(/Ana Souza/);
    expect(screen.queryByRole("button", { name: "Editar acesso" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Gerar código de recuperação" })).toBeNull();
    await click("Voltar à equipe");
    await click(/Lucas Alves/);
    await click("Gerar código de recuperação");
    expect(await screen.findByText("Código de recuperação gerado")).toBeVisible();
    const code = screen.getByText(/^\d{6}$/).textContent!;
    expect(demo.check("lucas@example.test", code, "recovery")).toBe(true);
    await click("Voltar à equipe");
    await click(/Lucas Alves/);
    await click("Editar acesso");
    expect(screen.getByLabelText("E-mail de acesso")).toHaveAttribute("readonly");
    fireEvent.click(screen.getByRole("switch"));
    await click("Salvar alterações");
    expect(await screen.findByText("Suspenso")).toBeVisible();
    expect(demo.active("operador")).toBe(false);
    expect(demo.check("lucas@example.test", code, "recovery")).toBe(false);
    expect(screen.queryByRole("button", { name: "Gerar código de recuperação" })).toBeNull();
  });

  it("retracts a code if the member is suspended in a concurrent session", async () => {
    setLocale("en");
    const { demo } = open("team");
    await click(/Júlia Nunes/);
    await click("Generate activation code");
    expect(await screen.findByText("Activation code ready")).toBeVisible();
    const { members } = await demo.setup.read();
    const invited = members.find((m) => m.id === "julia")!;
    await demo.setup.saveMember({ ...invited, status: "SUSPENDED" });
    await click("Refresh setup");
    expect(await screen.findByText(/access changed/)).toBeVisible();
    expect(screen.queryByText(/^\d{6}$/)).toBeNull();
  });
});
