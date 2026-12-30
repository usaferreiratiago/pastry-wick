import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";

import { api, ErroDeApi, usandoExemploLocal } from "@/lib/api";
import { sessionQueryKey, sessionRevision, sessionScope } from "@/lib/sessao";
import type {
  AcaoReposicaoInput,
  FiltroReposicoes,
  NovaReposicaoInput,
  Reposicao,
} from "@/lib/api";

const CHAVE_REPOSICOES = ["reposicoes"] as const;

function accessDenied(error: unknown) {
  return error instanceof ErroDeApi && (error.status === 401 || error.status === 403);
}

async function checkAccess<T>(client: QueryClient, operation: () => Promise<T>) {
  const revision = sessionRevision();
  try {
    return await operation();
  } catch (error) {
    // Permission can change while a queue is open. A denied action alone does not prove logout.
    if (!usandoExemploLocal && revision === sessionRevision() && accessDenied(error)) {
      void client.invalidateQueries({ queryKey: sessionQueryKey }, { cancelRefetch: false });
    }
    throw error;
  }
}

function queryScope() {
  return usandoExemploLocal ? [] : [sessionScope()];
}

function supplyOptions() {
  return queryOptions({
    queryKey: ["insumos", ...queryScope()] as const,
    enabled: usandoExemploLocal || Boolean(sessionScope()),
    queryFn: ({ client }) => checkAccess(client, () => api.listarInsumos()),
    staleTime: 5 * 60_000,
    retry: (count, error) => !accessDenied(error) && count < 3,
  });
}

// Keep the original demo query key available for static fixtures.
export const insumosQuery = supplyOptions();

export function reposicoesQuery(filtro: FiltroReposicoes = {}) {
  return queryOptions({
    queryKey: [...CHAVE_REPOSICOES, ...queryScope(), filtro.local ?? "todas"] as const,
    enabled: usandoExemploLocal || Boolean(sessionScope()),
    queryFn: ({ client }) => checkAccess(client, () => api.listarReposicoes(filtro)),
    retry: (count, error) => !accessDenied(error) && count < 3,
    // Nest has no change subscription. Poll only while the screen is active.
    refetchInterval: api.assinar ? false : 20_000,
  });
}

export function useInsumos() {
  return useQuery(supplyOptions());
}

/** Subscribe to demo changes in other views and browser tabs. */
export function useReposicoes(filtro: FiltroReposicoes = {}) {
  const queryClient = useQueryClient();

  useEffect(() => {
    return api.assinar?.(() => {
      void queryClient.invalidateQueries({ queryKey: CHAVE_REPOSICOES });
    });
  }, [queryClient]);

  return useQuery(reposicoesQuery(filtro));
}

function useAcao<TInput>(acao: (input: TInput) => Promise<Reposicao>) {
  const queryClient = useQueryClient();
  const revision = sessionRevision();
  const queryKey = [...CHAVE_REPOSICOES, ...queryScope()];
  return useMutation({
    // Never queue a write to resume automatically under a different session.
    networkMode: "always",
    mutationFn: (input: TInput) => checkAccess(queryClient, () => acao(input)),
    onSettled: () =>
      revision === sessionRevision() ? queryClient.invalidateQueries({ queryKey }) : undefined,
  });
}

export const useCriarReposicao = () =>
  useAcao((input: NovaReposicaoInput) => api.criarReposicao(input));
export const useCancelarReposicao = () =>
  useAcao((input: AcaoReposicaoInput) => api.cancelarReposicao(input));
export const useAssumirReposicao = () =>
  useAcao((input: AcaoReposicaoInput) => api.assumirReposicao(input));
export const useDespacharReposicao = () =>
  useAcao((input: AcaoReposicaoInput) => api.despacharReposicao(input));
export const useConfirmarRecebimento = () =>
  useAcao((input: AcaoReposicaoInput) => api.confirmarRecebimento(input));
