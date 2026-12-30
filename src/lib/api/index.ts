import { demoOperation } from "./demo-setup";
import { activeSession } from "../sessao";
import type { WickApi } from "./client";
import { criarHttpApi } from "./http";
import { criarMemoriaApi } from "./memory";

export { ErroDeApi, type WickApi } from "./client";
export type * from "./types";

const baseUrl = (import.meta.env["VITE_API_URL"] as string | undefined)?.trim();

/** True when the app uses only in-memory examples. */
export const usandoExemploLocal = !baseUrl;

/** Use the same-origin proxy for Nest or share demo state between the two views. */
export const api: WickApi = baseUrl
  ? criarHttpApi({ baseUrl: "/api/v1", getLocationId: () => activeSession()?.locationId ?? null })
  : criarMemoriaApi({
      latencia: 250,
      catalog: demoOperation.catalog,
      cart: demoOperation.cart,
      canal: "wick-web-exemplo",
    });
