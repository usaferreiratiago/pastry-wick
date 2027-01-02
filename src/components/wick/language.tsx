import { useSyncExternalStore } from "react";
import { Languages } from "lucide-react";
import { getLocale, setLocale, subscribeLocale, t, type Locale } from "@/lib/i18n";

const SUPPORTED_LOCALES: readonly Locale[] = ["en", "pt-BR", "es"];

function isLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function Language() {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getLocale);

  return (
    <label className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-current/25 bg-transparent px-2 text-sm font-semibold focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1">
      <Languages aria-hidden="true" size={17} />
      <select
        className="max-w-[6.8rem] cursor-pointer bg-transparent py-2 outline-none [&>option]:bg-popover [&>option]:text-popover-foreground"
        aria-label={t("Language", "Idioma", "Idioma")}
        value={locale}
        onChange={(e) => {
          const next = e.currentTarget.value;
          if (isLocale(next)) {
            setLocale(next);
          }
        }}
      >
        <option value="en">English</option>
        <option value="pt-BR">Português</option>
        <option value="es">Español</option>
      </select>
    </label>
  );
}
