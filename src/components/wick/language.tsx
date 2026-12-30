import { Languages } from "lucide-react";
import { getLocale, setLocale, t, type Locale } from "@/lib/i18n";
export function Language() {
  return (
    <label className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-current/25 bg-transparent px-2 text-sm font-semibold">
      <Languages aria-hidden size={17} />
      <select
        className="max-w-[6.8rem] cursor-pointer bg-transparent py-2 [&>option]:bg-white [&>option]:text-black"
        aria-label={t("Language", "Idioma", "Idioma")}
        value={getLocale()}
        onChange={(e) => setLocale(e.currentTarget.value as Locale)}
      >
        <option value="en">English</option>
        <option value="pt-BR">Português</option>
        <option value="es">Español</option>
      </select>
    </label>
  );
}
