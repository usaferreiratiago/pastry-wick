import { usandoExemploLocal } from "./index";
import { demoOperation } from "./demo-setup";
import type { Purpose } from "./setup";

type Login = { email: string; tenantId: string; password: string };
type Code = Omit<Login, "password"> & { purpose: Purpose; code: string };
type Result = "ok" | "invalid" | "unavailable";

async function post(path: string, data?: object): Promise<Result> {
  try {
    const response = await fetch("/api/v1/auth/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: data ? JSON.stringify(data) : null,
      cache: "no-store",
    });
    if (response.status >= 500 || response.status === 429) return "unavailable";
    return response.ok ? "ok" : "invalid";
  } catch {
    return "unavailable";
  }
}

export const accessApi = {
  async login({ email, tenantId, password }: Login) {
    return usandoExemploLocal
      ? ((await demoOperation.login(email, password)) ?? "invalid")
      : post("login", { email, password, tenantId: tenantId || undefined });
  },
  async verify(data: Code) {
    return usandoExemploLocal
      ? demoOperation.check(data.email, data.code, data.purpose)
        ? "ok"
        : "invalid"
      : post("verify-code", data);
  },
  async reset(data: Code & { password: string }) {
    return usandoExemploLocal
      ? ((await demoOperation.reset(data.email, data.code, data.purpose, data.password)) ??
          "invalid")
      : post("reset-password", data);
  },
  async choose(locationId: string) {
    return usandoExemploLocal
      ? demoOperation.choose(locationId)
        ? "ok"
        : "invalid"
      : post("location", { locationId });
  },
  async logout() {
    return usandoExemploLocal ? "ok" : post("logout");
  },
};
