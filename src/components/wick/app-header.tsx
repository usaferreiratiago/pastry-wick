import { t } from "@/lib/i18n";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";

import type { Perfil } from "@/lib/api";
import { usandoExemploLocal } from "@/lib/api";
import { SESSAO_EXEMPLO } from "@/lib/sessao";

import { WickLogo } from "./logo";

export function AppHeader({ perfil }: { perfil: Perfil }) {
  const sessao = SESSAO_EXEMPLO[perfil];

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            to="/"
            aria-label={t("Wick home", "Wick — início", "Wick — inicio")}
            className="shrink-0 rounded-md"
          >
            <WickLogo tom="escuro" />
          </Link>
          <div className="min-w-0 border-l border-primary-foreground/25 pl-4">
            <p className="truncate text-sm leading-tight font-semibold">
              {perfil === "operador"
                ? t("Operator", "Operador", "Operador")
                : t("Dispatch", "Central", "Central")}
            </p>
            <p className="text-xs leading-tight text-primary-foreground/90 sm:truncate">
              {sessao.nome}
              <span className="hidden sm:inline"> · {sessao.local}</span>
            </p>
          </div>
        </div>
        <Link
          to="/"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-secondary/85 focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-primary focus-visible:outline-hidden"
        >
          <ArrowLeftRight className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">
            {t("Switch view", "Trocar perfil", "Cambiar perfil")}
          </span>
          <span className="sm:hidden">{t("Profile", "Perfil", "Perfil")}</span>
        </Link>
      </div>
      {usandoExemploLocal ? (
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
