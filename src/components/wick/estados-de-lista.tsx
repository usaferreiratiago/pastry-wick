import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErroDeApi } from "@/lib/api";
import { t } from "@/lib/i18n";

export function ListaCarregando() {
  return (
    <div
      role="status"
      aria-live="polite"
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
  const detalhe =
    mensagem.trim() ||
    t(
      "Something went wrong. Try again.",
      "Algo deu errado. Tente novamente.",
      "Algo salió mal. Inténtalo de nuevo.",
    );

  return (
    <div role="alert" className="rounded-xl border border-destructive/40 bg-card p-6 text-center">
      <p className="font-semibold">
        {t(
          "Could not load requests.",
          "Não foi possível carregar as reposições.",
          "No se pudieron cargar las solicitudes.",
        )}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{detalhe}</p>
      <Button
        type="button"
        variant="outline"
        className="mt-4 cursor-pointer"
        onClick={aoTentarDeNovo}
      >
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

// eslint-disable-next-line react-refresh/only-export-components
export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ErroDeApi) {
    if (erro.kind === "unauthorized") {
      return t(
        "Your session expired. Sign in again.",
        "Sua sessão expirou. Entre novamente.",
        "Tu sesión expiró. Vuelve a iniciar sesión.",
      );
    }
    if (erro.kind === "forbidden") {
      return t(
        "You do not have permission to perform this action.",
        "Você não tem permissão para realizar esta ação.",
        "No tienes permiso para realizar esta acción.",
      );
    }
    if (erro.kind === "notFound") {
      return t(
        "The requested record was not found.",
        "O registro solicitado não foi encontrado.",
        "No se encontró el registro solicitado.",
      );
    }
    if (erro.kind === "conflict") {
      return t(
        "This record was updated by someone else. Refresh and try again.",
        "Este registro foi alterado por outra pessoa. Atualize e tente novamente.",
        "Este registro fue modificado. Actualiza e inténtalo de nuevo.",
      );
    }
    if (erro.kind === "network") {
      return t(
        "Connection error. Check your network and try again.",
        "Falha de conexão. Verifique sua rede e tente novamente.",
        "Error de conexión. Revisa tu red e inténtalo de nuevo.",
      );
    }
    if (erro.message.trim()) return erro.message.trim();
  }

  if (erro instanceof Error && erro.message.trim()) {
    return erro.message.trim();
  }

  return t(
    "Something went wrong. Try again.",
    "Algo deu errado. Tente novamente.",
    "Algo salió mal. Inténtalo de nuevo.",
  );
}
