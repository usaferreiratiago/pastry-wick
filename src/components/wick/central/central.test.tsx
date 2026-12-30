import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ErroDeApi } from "@/lib/api";
import { criarMemoriaApi } from "@/lib/api/memory";
import { setLocale } from "@/lib/i18n";
import { SESSAO_EXEMPLO } from "@/lib/sessao";

import { Central } from "./index";

vi.mock("@/components/wick/access", () => ({ SessionControls: () => null }));

afterEach(() => {
  vi.restoreAllMocks();
  setLocale("pt-BR");
});

function setup() {
  const memory = criarMemoriaApi();
  vi.spyOn(api, "listarReposicoes").mockImplementation(memory.listarReposicoes);
  const claim = vi.spyOn(api, "assumirReposicao").mockImplementation(memory.assumirReposicao);
  const dispatch = vi
    .spyOn(api, "despacharReposicao")
    .mockImplementation(memory.despacharReposicao);
  function open(order?: string) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <Central session={SESSAO_EXEMPLO.central} initialOrderId={order} />
      </QueryClientProvider>,
    );
  }
  return { memory, claim, dispatch, open };
}

const button = (name: string | RegExp) => screen.findByRole("button", { name });

describe("Dispatch queue", () => {
  it("keeps the same claim key after a lost response and blocks duplicate submissions", async () => {
    const { claim, open } = setup();
    claim.mockRejectedValueOnce(new ErroDeApi("Offline"));
    setLocale("en");
    open("rep-exemplo-1840");
    const first = await button("Claim request");
    fireEvent.click(first);
    fireEvent.click(first);
    expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
    expect(claim).toHaveBeenCalledTimes(1);
    fireEvent.click(await button("Claim request"));
    expect(await button("Prepare dispatch")).toBeVisible();
    expect(claim).toHaveBeenCalledTimes(2);
    const input = claim.mock.calls[0]?.[0];
    expect(input).toMatchObject({
      id: "rep-exemplo-1840",
      version: 1,
      idempotencyKey: expect.any(String),
    });
    expect(claim.mock.calls[1]?.[0]).toEqual(input);
  });

  it("shows the new owner after a concurrent claim and hides dispatch", async () => {
    const { memory, open } = setup();
    setLocale("es");
    await memory.assumirReposicao({ id: "rep-exemplo-1842", por: "Alex" });
    open("rep-exemplo-1842");
    expect(await screen.findByText("Alex tomó este pedido.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Preparar envío" })).toBeNull();
  });

  it("checks the ETA, preserves the draft and sends the reviewed details once", async () => {
    const { dispatch, open } = setup();
    open("rep-exemplo-1841");
    fireEvent.click(await button("Preparar envio"));
    const courier = screen.getByLabelText("Entregador");
    const arrival = screen.getByLabelText("Chegada prevista");
    fireEvent.change(courier, { target: { value: "Bruno" } });
    fireEvent.change(arrival, { target: { value: "2020-01-01T10:00" } });
    fireEvent.click(await button("Revisar envio"));
    expect(screen.getByRole("alert")).toHaveTextContent("futura");
    const future = "2099-12-31T12:00";
    fireEvent.change(arrival, { target: { value: future } });
    fireEvent.click(await button("Revisar envio"));
    expect(dispatch).not.toHaveBeenCalled();
    fireEvent.click(await button("Voltar"));
    expect(screen.getByLabelText("Entregador")).toHaveValue("Bruno");
    fireEvent.click(await button("Revisar envio"));
    const confirm = await button("Confirmar saída");
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(await screen.findByText(/Bruno saiu às/)).toBeVisible();
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
      id: "rep-exemplo-1841",
      version: 2,
      courierName: "Bruno",
      estimatedArrivalAt: new Date(future).toISOString(),
      idempotencyKey: expect.any(String),
    });
  });
  it("opens a received request from history and returns to the active queue", async () => {
    const { open } = setup();
    open();
    fireEvent.click(await button("Histórico"));
    fireEvent.click(await button(/#1838/));
    expect(screen.getByRole("heading", { name: "Comprovante de entrega" })).toBeVisible();
    expect(screen.getByText(/Lucas Alves confirmou/)).toBeVisible();
    fireEvent.click(await button("Voltar à fila"));
    expect(await button("Pedidos em aberto 4")).toBeVisible();
  });
});
