import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, type Reposicao } from "@/lib/api";
import { criarReposicoesExemplo } from "@/lib/api/seed";
import { setLocale } from "@/lib/i18n";
import { SESSAO_EXEMPLO } from "@/lib/sessao";

import { Tracking } from "./index";

const config = vi.hoisted(() => ({ demo: true }));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  get usandoExemploLocal() {
    return config.demo;
  },
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    search,
    children,
  }: {
    to: string;
    search: { order: string };
    children: ReactNode;
  }) => <a href={to + "?order=" + search.order}>{children}</a>,
}));

afterEach(() => {
  vi.restoreAllMocks();
  setLocale("pt-BR");
  config.demo = true;
});

function sample(status: Reposicao["status"]) {
  const match = criarReposicoesExemplo(Date.now()).find((item) => item.status === status);
  if (!match) throw new Error("Missing demo fixture");
  return match;
}

function track(order: Reposicao) {
  const client = new QueryClient();
  const back = vi.fn();
  const view = (value: Reposicao) => (
    <QueryClientProvider client={client}>
      <Tracking order={value} session={SESSAO_EXEMPLO.operador} onBack={back} />
    </QueryClientProvider>
  );
  const { rerender } = render(view(order));
  return { back, refresh: (updated: Reposicao) => rerender(view({ ...updated, id: order.id })) };
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

describe("cart tracking", () => {
  it("confirms the delivery only once and reuses the exact version and key on retry", async () => {
    const order = sample("despachada");
    const receive = vi
      .spyOn(api, "confirmarRecebimento")
      .mockRejectedValueOnce(new Error("private server error"))
      .mockResolvedValueOnce({ ...sample("recebida"), id: order.id });
    const { back } = track(order);
    expect(screen.getByText(/Bruno saiu/)).toBeVisible();
    click("Conferir entrega");
    const button = screen.getByRole("button", { name: "Confirmar recebimento" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).not.toHaveTextContent("private server error");
    expect(receive).toHaveBeenCalledTimes(1);
    click("Confirmar recebimento");
    expect(await screen.findByText("Tudo certo!")).toBeVisible();
    expect(screen.getByText("14 min")).toBeVisible();
    expect(receive).toHaveBeenCalledWith({
      id: order.id,
      version: 3,
      por: SESSAO_EXEMPLO.operador.nome,
      idempotencyKey: expect.any(String),
    });
    expect(receive.mock.calls[0]).toEqual(receive.mock.calls[1]);
    click("Voltar ao início");
    expect(back).toHaveBeenCalledOnce();
  });

  it("replaces an open confirmation screen with a receipt on a live update", () => {
    setLocale("en");
    const { refresh } = track(sample("assumida"));
    expect(screen.getByRole("heading", { name: "Being prepared" })).toBeVisible();
    refresh(sample("despachada"));
    click("Check delivery");
    expect(screen.getByText("Confirm receipt")).toBeVisible();
    refresh(sample("recebida"));
    expect(screen.getByText("All set!")).toBeVisible();
    expect(screen.queryByText("Confirm receipt")).toBeNull();
  });

  it("requires confirmation before canceling and links to the order in demo mode", async () => {
    setLocale("es");
    const order = sample("solicitada");
    const cancel = vi
      .spyOn(api, "cancelarReposicao")
      .mockResolvedValue({ ...order, status: "cancelada" });
    track(order);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/painel?order=" + order.id);
    click("Cancelar solicitud");
    click("Mantener solicitud");
    expect(cancel).not.toHaveBeenCalled();
    click("Cancelar solicitud");
    click("Sí, cancelar");
    await waitFor(() => expect(cancel).toHaveBeenCalledOnce());
    expect(await screen.findByText("Solicitud cancelada")).toBeVisible();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("hides demo-only controls for the real API", () => {
    config.demo = false;
    track(sample("solicitada"));
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar pedido" })).toBeNull();
  });
});
