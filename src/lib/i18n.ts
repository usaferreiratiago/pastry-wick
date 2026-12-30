export const locales = ["en", "pt-BR", "es"] as const;
export type Locale = (typeof locales)[number];
const key = "wick.language";
const listeners = new Set<() => void>();

export function chooseLocale(preferences: readonly string[]): Locale {
  for (const candidate of preferences) {
    const language = candidate.toLowerCase().split("-")[0];
    if (language === "pt") return "pt-BR";
    if (language === "es" || language === "en") return language;
  }
  return "en";
}

function initialLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const saved = localStorage.getItem(key);
    if (locales.some((item) => item === saved)) return saved as Locale;
  } catch {
    /* Private browsing can disable storage. */
  }
  return chooseLocale(navigator.languages ?? [navigator.language]);
}

let language = initialLocale();
export function getLocale() {
  return language;
}
export function setLocale(value: Locale) {
  if (typeof window === "undefined" || !locales.includes(value)) return;
  language = value;
  document.documentElement.lang = value;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Keep the choice in memory. */
  }
  for (const listener of listeners) listener();
}
export function subscribeLocale(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function t(en: string, pt: string, es: string) {
  return language === "en" ? en : language === "pt-BR" ? pt : es;
}
export const localTime = (value: string) =>
  new Intl.DateTimeFormat(getLocale(), { hour: "2-digit", minute: "2-digit" }).format(
    new Date(value),
  );
