import { t } from "@/lib/i18n";
import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function ListaCarregando() {
  return (
    <div
      role="status"
      aria-label={t("Loading requests", "Carregando reposições", "Cargando solicitudes")}
      className="space-y-4"
    >
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 rounded-xl border bg-card p-5">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-56 max-w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ))}
    </div>
  );
}

export function ListaComErro({
  mensagem,
  aoTentarDeNovo,
}: {
  mensagem: string;
  aoTentarDeNovo: () => void;
}) {
  return (
    <div role="alert" className="rounded-xl border border-destructive/40 bg-card p-6 text-center">
      <p className="font-semibold">
        {t(
          "Could not load requests.",
          "Não foi possível carregar as reposições.",
          "No se pudieron cargar las solicitudes.",
        )}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{mensagem}</p>
      <Button variant="outline" className="mt-4" onClick={aoTentarDeNovo}>
        <RefreshCw aria-hidden="true" />
        {t("Try again", "Tentar de novo", "Volver a intentar")}
      </Button>
    </div>
  );
}

export function ListaVazia({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-card/60 p-8 text-center">
      <p className="font-semibold">{titulo}</p>
      {children ? <div className="mt-1 text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function mensagemDeErro(erro: unknown): string {
  return erro instanceof Error && erro.message
    ? erro.message
    : t(
        "Something went wrong. Try again.",
        "Algo deu errado. Tente novamente.",
        "Algo salió mal. Inténtalo de nuevo.",
      );
}
