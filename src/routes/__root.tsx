import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { getLocale, subscribeLocale, t } from "@/lib/i18n";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          {t("Page not found", "Página não encontrada", "Página no encontrada")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "This page is no longer available.",
            "Esta página não está mais disponível.",
            "Esta página ya no está disponible.",
          )}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("Back to home", "Voltar ao início", "Volver al inicio")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t(
            "This page could not load",
            "Não foi possível carregar a página",
            "No se pudo cargar la página",
          )}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "Try again or return to the home page.",
            "Tente novamente ou volte ao início.",
            "Inténtalo de nuevo o vuelve al inicio.",
          )}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("Try again", "Tentar de novo", "Volver a intentar")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("Back to home", "Voltar ao início", "Volver al inicio")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Wick · Supply replenishment" },
      {
        name: "description",
        content: "Request, dispatch and track supplies between carts and the central team.",
      },
      { name: "author", content: "Wick" },
      { property: "og:title", content: "Wick · Supply replenishment" },
      {
        property: "og:description",
        content: "Request, dispatch and track supplies between carts and the central team.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "apple-touch-icon", href: "/wick/avatar.png" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <LocalizedOutlet />
      <Toaster position="bottom-right" richColors />
    </QueryClientProvider>
  );
}

function LocalizedOutlet() {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, () => null);
  useEffect(() => {
    if (!locale) return;
    document.documentElement.lang = locale;
    document.title = t(
      "Wick · Supply replenishment",
      "Wick · Reposição de insumos",
      "Wick · Reposición de insumos",
    );
  }, [locale]);
  if (!locale)
    return (
      <div aria-busy="true" className="grid min-h-screen place-items-center">
        <img width="130" src="/wick/logo.svg" alt="Wick" />
      </div>
    );
  return <Outlet />;
}
