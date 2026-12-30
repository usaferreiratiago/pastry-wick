import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { criarMemoriaApi } from "@/lib/api/memory";
import { setLocale } from "@/lib/i18n";
import { duration } from "@/lib/reposicao/presentation";
import { SESSAO_EXEMPLO } from "@/lib/sessao";
import { Operator } from "./index";

vi.mock("../access", () => ({ SessionControls: () => null }));
afterEach(() => {
  vi.restoreAllMocks();
  setLocale("pt-BR");
});

function setup(orderId?: string) {
  const memory = criarMemoriaApi();
  vi.spyOn(api, "listarReposicoes").mockImplementation(memory.listarReposicoes);
  vi.spyOn(api, "listarInsumos").mockImplementation(memory.listarInsumos);
  const select = vi.fn();
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <Operator session={SESSAO_EXEMPLO.operador} orderId={orderId} select={select} />
    </QueryClientProvider>,
  );
  return select;
}

describe("Operator home", () => {
  it("opens the active request for the operator's cart from Home and Updates", async () => {
    setLocale("en");
    const select = setup();
    fireEvent.click(await screen.findByRole("button", { name: "View order" }));
    expect(select).toHaveBeenCalledWith("rep-exemplo-1842");
    fireEvent.click(screen.getByRole("button", { name: "Updates" }));
    fireEvent.click(await screen.findByRole("button", { name: /REP-1842/ }));
    expect(select).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/REP-1839/)).not.toBeInTheDocument();
  });
  it("opens a quick order in Spanish with its supply preselected", async () => {
    setLocale("es");
    setup();
    fireEvent.click(await screen.findByRole("button", { name: /Hielo/ }));
    expect(await screen.findByLabelText("Cantidad 1")).toBeVisible();
    expect(screen.getByRole("button", { name: "Revisar solicitud" })).toBeVisible();
  });
  it("keeps another cart's order unavailable even through a direct link", async () => {
    setLocale("en");
    const select = setup("rep-exemplo-1839");
    expect(await screen.findByText("Order unavailable")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(select).toHaveBeenCalledWith();
  });
  it("shows the same whole elapsed minutes on both receipts", () => {
    const start = "2026-01-01T00:00:00Z";
    expect(duration(start, "2026-01-01T00:00:59Z")).toBe("< 1 min");
    expect(duration(start, "2026-01-01T01:05:59Z")).toBe("1 h 5 min");
  });
});
