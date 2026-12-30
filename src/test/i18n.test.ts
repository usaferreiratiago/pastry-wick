import { afterEach, expect, it } from "vitest";
import { chooseLocale, setLocale, t } from "@/lib/i18n";
afterEach(() => setLocale("pt-BR"));
it("uses the first supported language and defaults to English", () => {
  expect(chooseLocale(["fr", "es-PE", "en-GB"])).toBe("es");
  expect(chooseLocale(["pt", "en"])).toBe("pt-BR");
  expect(chooseLocale(["zh-TW"])).toBe("en");
});
it("switches and remembers the interface language", () => {
  setLocale("es");
  expect(t("Ice", "Gelo", "Hielo")).toBe("Hielo");
  expect(document.documentElement.lang).toBe("es");
  setLocale("en");
  expect(t("Ice", "Gelo", "Hielo")).toBe("Ice");
  expect(localStorage.getItem("wick.language")).toBe("en");
});
