import { getLocale, localTime, t } from "@/lib/i18n";

export function shortDate(iso: string) {
  const date = new Date(iso);
  const day =
    date.toDateString() === new Date().toDateString()
      ? t("Today", "Hoje", "Hoy")
      : date.toLocaleDateString(getLocale(), { month: "short", day: "numeric" });
  return day + ", " + localTime(iso);
}
