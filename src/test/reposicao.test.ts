import { describe, expect, it } from "vitest";

import { ErroDeApi } from "@/lib/api/client";
import { criarMemoriaApi } from "@/lib/api/memory";
import { INSUMOS_EXEMPLO } from "@/lib/api/seed";
import type { NovaReposicaoInput } from "@/lib/api/types";
import { ordenarFilaDaCentral } from "@/lib/reposicao/fila";
import {
  perfilPodeMoverPara,
  podeTransicionar,
  validarNovaReposicao,
} from "@/lib/reposicao/regras";

const pedido: NovaReposicaoInput = {
  local: "Carrinho 024 · MASP",
  solicitante: "Lucas Alves",
  prioridade: "normal",
  observacao: "",
  itens: [{ insumoId: "ins-gelo", quantidade: 3 }],
};

describe("replenishment workflow", () => {
  it("progresses through requested, claimed, dispatched and received", async () => {
    const api = criarMemoriaApi();
    const nova = await api.criarReposicao(pedido);
    expect(nova.status).toBe("solicitada");
    expect(nova.responsavel).toBeNull();

    const assumida = await api.assumirReposicao({ id: nova.id, por: "Ana Souza" });
    expect(assumida.status).toBe("assumida");
    expect(assumida.responsavel).toBe("Ana Souza");

    const despachada = await api.despacharReposicao({ id: nova.id, por: "Ana Souza" });
    expect(despachada.status).toBe("despachada");

    const recebida = await api.confirmarRecebimento({ id: nova.id, por: "Lucas Alves" });
    expect(recebida.status).toBe("recebida");
    expect(recebida.historico.map((e) => e.status)).toEqual([
      "solicitada",
      "assumida",
      "despachada",
      "recebida",
    ]);
  });

  it("blocks out-of-order dispatch and receipt", async () => {
    const api = criarMemoriaApi();
    const nova = await api.criarReposicao(pedido);
    await expect(api.despacharReposicao({ id: nova.id, por: "Ana Souza" })).rejects.toThrow(
      ErroDeApi,
    );
    await expect(api.confirmarRecebimento({ id: nova.id, por: "Lucas Alves" })).rejects.toThrow(
      ErroDeApi,
    );
  });

  it("only allows cancellation before a claim", async () => {
    const api = criarMemoriaApi();
    const a = await api.criarReposicao(pedido);
    expect((await api.cancelarReposicao({ id: a.id, por: "Lucas Alves" })).status).toBe(
      "cancelada",
    );

    const b = await api.criarReposicao(pedido);
    await api.assumirReposicao({ id: b.id, por: "Ana Souza" });
    await expect(api.cancelarReposicao({ id: b.id, por: "Lucas Alves" })).rejects.toThrow(
      ErroDeApi,
    );
    expect(podeTransicionar("recebida", "cancelada")).toBe(false);
  });

  it("distinguishes operator and dispatch actions", () => {
    expect(perfilPodeMoverPara("central", "assumida")).toBe(true);
    expect(perfilPodeMoverPara("central", "despachada")).toBe(true);
    expect(perfilPodeMoverPara("central", "recebida")).toBe(false);
    expect(perfilPodeMoverPara("operador", "recebida")).toBe(true);
    expect(perfilPodeMoverPara("operador", "despachada")).toBe(false);
  });

  it("restricts operators to their cart while dispatch sees all carts", async () => {
    const api = criarMemoriaApi();
    const todas = await api.listarReposicoes();
    const doCentro = await api.listarReposicoes({ local: "Carrinho 024 · MASP" });
    expect(doCentro.length).toBeGreaterThan(0);
    expect(doCentro.length).toBeLessThan(todas.length);
    expect(doCentro.every((r) => r.local === "Carrinho 024 · MASP")).toBe(true);
  });

  it("notifies subscribers when data changes", async () => {
    const api = criarMemoriaApi();
    let avisos = 0;
    const cancelar = api.assinar?.(() => avisos++);
    await api.criarReposicao(pedido);
    expect(avisos).toBe(1);
    cancelar?.();
    await api.criarReposicao(pedido);
    expect(avisos).toBe(1);
  });
});

describe("request validation", () => {
  it("accepts a complete request", () => {
    expect(validarNovaReposicao(pedido, INSUMOS_EXEMPLO)).toBeNull();
  });

  it("requires at least one supply", () => {
    const erros = validarNovaReposicao({ ...pedido, itens: [] }, INSUMOS_EXEMPLO);
    expect(erros?.geral).toBe("Inclua pelo menos um insumo.");
  });

  it("rejects zero, fractional quantities and values above 999", () => {
    for (const quantidade of [0, 1.5, 1000, Number.NaN]) {
      const erros = validarNovaReposicao(
        { ...pedido, itens: [{ insumoId: "ins-gelo", quantidade }] },
        INSUMOS_EXEMPLO,
      );
      expect(erros?.itens[0]).toBeTruthy();
    }
  });

  it("rejects duplicates and supplies outside the catalog", () => {
    const repetido = validarNovaReposicao(
      {
        ...pedido,
        itens: [
          { insumoId: "ins-gelo", quantidade: 1 },
          { insumoId: "ins-gelo", quantidade: 2 },
        ],
      },
      INSUMOS_EXEMPLO,
    );
    expect(repetido?.itens[0]).toBeUndefined();
    expect(repetido?.itens[1]).toBeTruthy();

    const desconhecido = validarNovaReposicao(
      { ...pedido, itens: [{ insumoId: "nao-existe", quantidade: 1 }] },
      INSUMOS_EXEMPLO,
    );
    expect(desconhecido?.itens[0]).toBeTruthy();
  });

  it("rejects invalid requests in the in-memory adapter", async () => {
    const api = criarMemoriaApi();
    await expect(api.criarReposicao({ ...pedido, itens: [] })).rejects.toThrow(
      "Inclua pelo menos um insumo.",
    );
  });
});

describe("dispatch queue", () => {
  it("puts unclaimed requests before claimed ones and prioritizes urgent requests", async () => {
    const api = criarMemoriaApi();
    const fila = ordenarFilaDaCentral(await api.listarReposicoes());
    expect(fila.map((r) => r.codigo)).toEqual([
      "REP-1842", // aguardando, urgente
      "REP-1840", // aguardando, normal
      "REP-1841", // assumida
      "REP-1839", // despachada
      "REP-1838", // recebida
    ]);
  });
});
