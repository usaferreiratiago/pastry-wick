import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, PackageOpen, Store } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Access } from "@/components/wick/access";
import { Language } from "@/components/wick/language";
import { WickLogo } from "@/components/wick/logo";
import { getLocale, subscribeLocale, t } from "@/lib/i18n";
import { usandoExemploLocal } from "@/lib/api";

export const Route = createFileRoute("/")({ component: Home });
function Home() {
  useSyncExternalStore(subscribeLocale, getLocale, getLocale);
  if (!usandoExemploLocal) return <Access />;
  const views = [
    {
      to: "/app",
      icon: Store,
      title: t("Cart operator", "Operador do carrinho", "Operador del carrito"),
      detail: t(
        "Request supplies and confirm delivery.",
        "Peça insumos e confirme a entrega.",
        "Pide insumos y confirma la entrega.",
      ),
    },
    {
      to: "/painel",
      icon: PackageOpen,
      title: t("Central team", "Central de abastecimento", "Central de abastecimiento"),
      detail: t(
        "Pick up requests and dispatch supplies.",
        "Assuma os pedidos e envie os insumos.",
        "Asume los pedidos y envía los insumos.",
      ),
    },
  ] as const;
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl content-center gap-8 px-5 py-8 md:grid-cols-[1fr_1.08fr] md:items-center md:gap-12">
      <header className="flex items-center justify-between md:col-span-2">
        <WickLogo className="w-32" />
        <Language />
      </header>
      <section className="relative flex min-h-56 flex-col justify-between overflow-hidden rounded-[26px] bg-primary p-6 text-white md:min-h-[430px] md:p-9">
        <div className="relative z-10 w-full">
          <span className="text-xs font-extrabold tracking-widest text-secondary uppercase">
            {t("Demo", "Demonstração", "Demostración")} · Pastel da Vila
          </span>
          <h1 className="mt-5 w-min text-[clamp(1.45rem,7vw,2rem)] leading-[1.09] font-extrabold tracking-tight md:w-full md:text-[2.65rem]">
            {t("Order supplies", "Pedir insumos", "Pedir insumos")}
          </h1>
        </div>
        <img
          className="absolute right-2 bottom-2 w-[46%] max-w-[265px] md:right-7 md:bottom-6 md:w-3/4"
          src="/wick/cart.svg"
          alt=""
        />
      </section>
      <section>
        <h2 className="mb-5 text-2xl font-extrabold">
          {t("Choose a view", "Escolha seu perfil", "Elige tu perfil")}
        </h2>
        <div className="grid gap-3">
          {views.map(({ to, icon: Icon, title, detail }) => (
            <Link
              key={to}
              to={to}
              search={{ access: "login" }}
              className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-[18px] border bg-white p-4 transition hover:border-primary md:gap-4 md:p-5"
            >
              <span className="rounded-full bg-amber-100 p-3 text-primary">
                <Icon />
              </span>
              <div>
                <strong className="block text-lg">{title}</strong>
                <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
              </div>
              <ArrowRight size={19} className="text-primary" />
            </Link>
          ))}
        </div>
        <p className="mt-5 text-sm text-muted-foreground">
          {t(
            "Use sample data only. Refreshing resets this demo.",
            "Use apenas dados fictícios. Recarregar reinicia a demonstração.",
            "Usa solo datos ficticios. La demostración se reinicia al recargar.",
          )}
        </p>
      </section>
    </main>
  );
}
