import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ErroDeApi, usandoExemploLocal } from "@/lib/api";
import { remoteSetup, type Purpose } from "@/lib/api/setup";
import { demoSetup } from "@/lib/api/demo-setup";
import { sessionQueryKey, sessionScope } from "@/lib/sessao";

export type {
  Cart,
  Supply,
  Member,
  SetupData,
  AccessCode,
  MemberInput,
  RecordInput,
} from "@/lib/api/setup";

export function useSetup() {
  const api = usandoExemploLocal ? demoSetup : remoteSetup;
  const client = useQueryClient();
  const scope = usandoExemploLocal ? "demo" : sessionScope();
  function check(error: unknown) {
    if (
      !usandoExemploLocal &&
      error instanceof ErroDeApi &&
      (error.status === 401 || error.status === 403)
    ) {
      void client.invalidateQueries({ queryKey: sessionQueryKey });
    }
  }
  const query = useQuery({
    queryKey: ["setup", scope],
    queryFn: async ({ signal }) => {
      try {
        return await api.read(signal);
      } catch (error) {
        if (!signal.aborted) check(error);
        throw error;
      }
    },
    enabled: Boolean(scope),
    retry: false,
  });
  const options = {
    networkMode: "always" as const,
    retry: false as const,
    onError: check,
    onSuccess: async () => {
      if (!usandoExemploLocal && sessionScope() !== scope) return;
      await Promise.all(
        ["setup", "insumos", "reposicoes"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  };
  const cart = useMutation({ ...options, mutationFn: api.saveCart });
  const supply = useMutation({ ...options, mutationFn: api.saveSupply });
  const member = useMutation({ ...options, mutationFn: api.saveMember });
  const code = useMutation({
    networkMode: "always",
    retry: false,
    gcTime: 0,
    onError: check,
    mutationFn: ({ id, purpose }: { id: string; purpose: Purpose }) => api.issueCode(id, purpose),
  });
  async function issueCode(id: string, purpose: Purpose) {
    try {
      return await code.mutateAsync({ id, purpose });
    } finally {
      code.reset();
    }
  }
  return {
    query,
    saveCart: cart.mutateAsync,
    saveMember: member.mutateAsync,
    saveSupply: supply.mutateAsync,
    issueCode,
    busy: cart.isPending || supply.isPending || member.isPending || code.isPending,
  };
}
