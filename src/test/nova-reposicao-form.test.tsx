import { setLocale } from "@/lib/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NovaReposicaoForm } from "@/components/wick/nova-reposicao-form";
import { insumosQuery } from "@/hooks/use-reposicoes";
import { api } from "@/lib/api";
import { criarMemoriaApi } from "@/lib/api/memory";
import { QUANTIDADE_MAXIMA } from "@/lib/reposicao/regras";

const supplies = [
  { id: "gelo", nome: "Gelo", unidadeMedida: "saco de 5 kg" },
  { id: "oleo", nome: "Óleo", unidadeMedida: "galão" },
];
const operator = { local: "Carrinho 024", solicitante: "Lucas" };

afterEach(() => {
  vi.restoreAllMocks();
  setLocale("pt-BR");
});

function renderForm(props: Partial<ComponentProps<typeof NovaReposicaoForm>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(insumosQuery.queryKey, supplies);
  const memory = criarMemoriaApi({ insumos: supplies });
  const create = vi.spyOn(api, "criarReposicao").mockImplementation(memory.criarReposicao);
  const list = vi.spyOn(api, "listarInsumos").mockImplementation(memory.listarInsumos);
  const view = (extras: Partial<ComponentProps<typeof NovaReposicaoForm>>) => (
    <QueryClientProvider client={client}>
      <NovaReposicaoForm {...operator} {...props} {...extras} />
    </QueryClientProvider>
  );
  const { rerender } = render(view({}));
  return { create, list, changeLocation: (local: string) => rerender(view({ local })) };
}

function button(name: string | RegExp) {
  return screen.getByRole("button", { name });
}

function click(name: string | RegExp) {
  fireEvent.click(button(name));
}

describe("new replenishment request", () => {
  it("starts with the catalog and allows navigating back without submitting", () => {
    const onBack = vi.fn();
    const { create } = renderForm({ onBack });
    expect(screen.getByRole("heading", { name: "Nova reposição" })).toHaveFocus();
    expect(button(/Gelo/)).toHaveTextContent("Saco de 5 kg");
    expect(screen.queryByRole("button", { name: "Revisar pedido" })).toBeNull();
    click(/Gelo/);
    expect(screen.getByRole("heading", { name: "Pedir reposição" })).toHaveFocus();
    click("Voltar");
    expect(button(/Óleo/)).toBeVisible();
    click("Voltar");
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
  });

  it("opens shortcuts at quantity selection and blocks invalid quantities", () => {
    const { create } = renderForm({ initialSupplyId: "gelo" });
    const field = screen.getByRole("spinbutton", { name: "Quantidade 1" });
    const decrease = button("Diminuir quantidade do insumo 1");
    const increase = button("Aumentar quantidade do insumo 1");
    expect(decrease).toBeDisabled();
    fireEvent.click(increase);
    expect(field).toHaveValue(2);
    expect(button("2")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(decrease);
    expect(field).toHaveValue(1);
    click("3");
    expect(field).toHaveValue(3);
    expect(screen.getByText("3 sacos de gelo")).toBeVisible();
    fireEvent.change(field, { target: { value: String(QUANTIDADE_MAXIMA) } });
    expect(increase).toBeDisabled();

    for (const value of ["", "0", "1.5", String(QUANTIDADE_MAXIMA + 1)]) {
      fireEvent.change(field, { target: { value } });
      click("Revisar pedido");
      expect(field).toBeInvalid();
      expect(field).toHaveAccessibleDescription(screen.getByRole("alert").textContent);
      expect(field).toHaveFocus();
      expect(screen.queryByRole("button", { name: "Enviar à central" })).toBeNull();
    }
    expect(create).not.toHaveBeenCalled();
  });

  it("reviews multiple supplies, preserves edits, submits once and clears on success", async () => {
    const onCreate = vi.fn();
    const { create } = renderForm({ onCreate, endereco: "Av. Paulista, 1578" });
    click(/Gelo/);
    click("2");
    click("Adicionar insumo");
    expect(button(/Gelo/)).toBeDisabled();
    click(/Óleo/);
    expect(button("Adicionar insumo")).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Quantidade 2"), { target: { value: "12" } });
    click("Acabou");
    click("Observação");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  Antes do almoço  " } });
    click("Revisar pedido");

    expect(screen.getByRole("heading", { name: "Revisar pedido" })).toHaveFocus();
    for (const text of [
      "2 sacos de gelo",
      "Saco de 5 kg",
      "12 galões de óleo",
      "Galão",
      operator.local,
      "Av. Paulista, 1578",
      operator.solicitante,
      "Acabou",
      "Urgente",
      "Antes do almoço",
    ]) {
      expect(screen.getByText(text)).toBeVisible();
    }
    click("Editar pedido");
    expect(screen.getByLabelText("Quantidade 2")).toHaveValue(12);
    expect(button("Acabou")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("textbox")).toHaveValue("  Antes do almoço  ");
    click("Diminuir quantidade do insumo 2");
    click("Revisar pedido");
    expect(screen.getByText("11 galões de óleo")).toBeVisible();
    expect(create).not.toHaveBeenCalled();

    const send = button("Enviar à central");
    fireEvent.click(send);
    fireEvent.click(send);
    expect(await screen.findByRole("button", { name: /Gelo/ })).toBeEnabled();
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "solicitada", codigo: expect.any(String) }),
    );
    click(/Gelo/);
    expect(screen.getByRole("spinbutton")).toHaveValue(1);
    expect(button("Acabando")).toHaveAttribute("aria-pressed", "true");
    click("Observação");
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      ...operator,
      idempotencyKey: expect.stringMatching(/^[\da-f-]{36}$/i),
      prioridade: "urgente",
      observacao: "Antes do almoço",
      itens: [
        { insumoId: "gelo", quantidade: 2 },
        { insumoId: "oleo", quantidade: 11 },
      ],
    });
  });

  it("keeps the review and key after failure, including a trip back without changes", async () => {
    const { create } = renderForm();
    create.mockRejectedValueOnce(new Error("Falha no envio"));
    const notify = vi.spyOn(toast, "error");
    click(/Gelo/);
    click("Adicionar insumo");
    click(/Óleo/);
    click("Remover insumo 1");
    click("Revisar pedido");
    expect(screen.getByText("Normal")).toBeVisible();
    expect(screen.getByText("Acabando")).toBeVisible();
    expect(screen.queryByText("Observação")).toBeNull();
    click("Enviar à central");
    await waitFor(() => expect(notify).toHaveBeenCalledWith("Falha no envio"));
    expect(screen.getByText("1 galão de óleo")).toBeVisible();
    expect(screen.queryByText(/gelo/)).toBeNull();
    click("Voltar");
    click("Revisar pedido");
    click("Enviar à central");
    expect(await screen.findByRole("button", { name: /Gelo/ })).toBeEnabled();
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1]).toEqual(create.mock.calls[0]);
  });

  it("uses a fresh key when editing a failed request", async () => {
    const { create } = renderForm({ initialSupplyId: "gelo" });
    create.mockRejectedValueOnce(new Error("Sem rede"));
    click("Revisar pedido");
    click("Enviar à central");
    await waitFor(() => expect(button("Editar pedido")).toBeEnabled());
    click("Editar pedido");
    click("2");
    click("Revisar pedido");
    click("Enviar à central");
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(create.mock.calls[1]?.[0].idempotencyKey).not.toBe(
      create.mock.calls[0]?.[0].idempotencyKey,
    );
  });

  it.each([
    { change: "removed", catalog: supplies.slice(1), message: /não está no catálogo/ },
    {
      change: "updated",
      catalog: [{ id: "gelo", nome: "Gelo", unidadeMedida: "saco de 10 kg" }],
      message: /catálogo mudou/,
    },
  ])("blocks sending when the supply was $change during review", async ({ catalog, message }) => {
    const { create, list } = renderForm({ initialSupplyId: "gelo" });
    click("Revisar pedido");
    list.mockResolvedValueOnce(catalog);
    click("Enviar à central");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(create).not.toHaveBeenCalled();
  });

  it("requires another review when the destination changes", () => {
    const { create, changeLocation } = renderForm({ initialSupplyId: "gelo" });
    click("Revisar pedido");
    changeLocation("Outro carrinho");
    click("Enviar à central");
    expect(screen.getByRole("alert")).toHaveTextContent("destino ou solicitante mudou");
    expect(create).not.toHaveBeenCalled();
  });

  it("does not submit under a new location while the catalog check is pending", async () => {
    const { create, list, changeLocation } = renderForm({ initialSupplyId: "gelo" });
    let release!: (items: typeof supplies) => void;
    list.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    click("Revisar pedido");
    click("Enviar à central");
    expect(button("Enviando…")).toBeDisabled();
    changeLocation("Carrinho 025");
    release(supplies);
    expect(await screen.findByRole("alert")).toHaveTextContent("destino ou solicitante mudou");
    expect(create).not.toHaveBeenCalled();
  });
});

describe("request localization", () => {
  it.each([
    {
      locale: "en",
      title: "New request",
      supply: /Ice/,
      quantity: "Quantity 1",
      packageLabel: "5 kg bag",
      amount: "2 bags of ice",
      missing: "Out of stock",
      review: "Review request",
      send: "Send to central team",
      destination: "Cart 024",
      validation: "The minimum quantity is 1.",
    },
    {
      locale: "es",
      title: "Nueva solicitud",
      supply: /Hielo/,
      quantity: "Cantidad 1",
      packageLabel: "Bolsa de 5 kg",
      amount: "2 bolsas de hielo",
      missing: "Agotado",
      review: "Revisar solicitud",
      send: "Enviar al equipo central",
      destination: "Carrito 024",
      validation: "La cantidad mínima es 1.",
    },
  ] as const)(
    "localizes the catalog, quantities and validation in $locale without changing the API payload",
    async (labels) => {
      setLocale(labels.locale);
      const { create } = renderForm();
      expect(screen.getByRole("heading", { name: labels.title })).toBeVisible();
      click(labels.supply);
      expect(screen.getByText(labels.packageLabel)).toBeVisible();
      const field = screen.getByLabelText(labels.quantity);
      fireEvent.change(field, { target: { value: "0" } });
      click(labels.review);
      expect(field).toHaveAccessibleDescription(labels.validation);
      click("2");
      click(labels.missing);
      click(labels.review);
      expect(screen.getByText(labels.amount)).toBeVisible();
      expect(screen.getByText(labels.destination)).toBeVisible();
      click(labels.send);
      await waitFor(() =>
        expect(create).toHaveBeenCalledWith(
          expect.objectContaining({
            ...operator,
            prioridade: "urgente",
            itens: [{ insumoId: "gelo", quantidade: 2 }],
          }),
        ),
      );
    },
  );
});
