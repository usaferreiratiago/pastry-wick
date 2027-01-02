import { useEffect, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";

import type { Perfil } from "@/lib/api";
import { usandoExemploLocal } from "@/lib/api";
import { getLocale, subscribeLocale, t } from "@/lib/i18n";
import { readSession, sessionQueryKey, sessionScope, SESSAO_EXEMPLO } from "@/lib/sessao";

import { WickLogo } from "./logo";

export function AppHeader({ perfil }: { perfil: Perfil }) {
  useSyncExternalStore(subscribeLocale, getLocale, getLocale);
  const queryClient = useQueryClient();
  const isDemo = usandoExemploLocal;

  const sessionQuery = useQuery({
    queryKey: sessionQueryKey,
    queryFn: ({ signal }) => readSession(signal),
    enabled: !isDemo && typeof window !== "undefined",
    retry: false,
    staleTime: 30_000,
  });

  const sessao = isDemo ? SESSAO_EXEMPLO[perfil] : (sessionQuery.data ?? SESSAO_EXEMPLO[perfil]);
  const scope = sessionScope(sessionQuery.data ?? null);

  useEffect(() => {
    if (isDemo || !scope) return;
    queryClient.invalidateQueries({ queryKey: sessionQueryKey });
  }, [isDemo, queryClient, scope]);

  const roleLabel =
    perfil === "operador"
      ? t("Operator", "Operador", "Operador")
      : t("Dispatch", "Central", "Central");

  const displayName =
    !isDemo && sessionQuery.isPending ? t("Loading…", "Carregando…", "Cargando…") : sessao.nome;

  const displayLocation = !isDemo && sessionQuery.isPending ? "" : sessao.local;

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            to="/"
            aria-label={t("Wick home", "Wick — início", "Wick — inicio")}
            className="shrink-0 cursor-pointer rounded-md focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-primary focus-visible:outline-hidden"
          >
            <WickLogo tom="escuro" />
          </Link>
          <div className="min-w-0 border-l border-primary-foreground/25 pl-4">
            <p className="truncate text-sm leading-tight font-semibold">{roleLabel}</p>
            <p className="text-xs leading-tight text-primary-foreground/90 sm:truncate">
              {displayName}
              {displayLocation ? (
                <span className="hidden sm:inline"> · {displayLocation}</span>
              ) : null}
            </p>
          </div>
        </div>
        {isDemo ? (
          <Link
            to="/"
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-md bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-secondary/85 focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-primary focus-visible:outline-hidden"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">
              {t("Switch view", "Trocar perfil", "Cambiar perfil")}
            </span>
            <span className="sm:hidden">{t("Profile", "Perfil", "Perfil")}</span>
          </Link>
        ) : (
          <span className="inline-flex min-h-11 shrink-0 items-center rounded-md bg-primary-foreground/10 px-3 py-2 text-xs font-semibold tracking-wide uppercase">
            {roleLabel}
          </span>
        )}
      </div>
      {isDemo ? (
        <p className="bg-primary-deep px-4 py-1.5 text-center text-xs text-primary-foreground/85">
          {t(
            "Refreshing resets the demo.",
            "Recarregar reinicia a demonstração.",
            "La demostración se reinicia al recargar.",
          )}
        </p>
      ) : null}
    </header>
  );
}
