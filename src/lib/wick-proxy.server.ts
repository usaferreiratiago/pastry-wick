import { z } from "zod";

const prefix = "/api/v1";
const orders = prefix + "/replenishments";
const login = prefix + "/auth/login";
const logout = prefix + "/auth/logout";
const verify = prefix + "/auth/verify-code";
const reset = prefix + "/auth/reset-password";
const choose = prefix + "/auth/location";
const setup = prefix + "/setup";
const anonymous = [login, verify, reset];
const cookieName = "wick_session";
const tokenPattern = /^[A-Za-z0-9._-]{1,3800}$/;
const credentials = z.strictObject({
  email: z.string().trim().min(1),
  password: z.string().min(1),
  tenantId: z.uuid().optional(),
});
const codeInput = z.strictObject({
  tenantId: z.uuid(),
  email: z.email().max(254),
  purpose: z.enum(["activation", "recovery"]),
  code: z.string().regex(/^[0-9]{6}$/),
});
const passwordInput = codeInput.extend({
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((password) => new TextEncoder().encode(password).length <= 72),
});
const session = z.object({
  accessToken: z.string().regex(tokenPattern),
  expiresIn: z.number().int().positive(),
});

function isAllowed(url: URL, method: string) {
  const { pathname, search } = url;
  if (method === "GET" && (pathname === orders || pathname === prefix + "/catalog/supplies")) {
    return true;
  }
  if (search) return false;
  if (method === "GET" && (pathname === orders + "/context" || pathname === setup)) return true;
  if (pathname.startsWith(setup + "/")) {
    const parts = pathname.slice(setup.length + 1).split("/");
    if (!["carts", "supplies", "members"].includes(parts[0] ?? "")) return false;
    if (parts.length === 1) return method === "POST";
    if (!z.uuid().safeParse(parts[1]).success) return false;
    if (parts.length === 2) return method === "PATCH";
    return method === "POST" && parts.length === 3 && parts[0] === "members" && parts[2] === "code";
  }
  if (method === "POST" && [...anonymous, choose, logout, orders].includes(pathname)) return true;
  if (!pathname.startsWith(orders + "/")) return false;
  const segments = pathname.slice(orders.length + 1).split("/");
  if (!z.uuid().safeParse(segments[0]).success) return false;
  if (method === "GET") return segments.length === 1;
  return (
    method === "POST" &&
    segments.length === 2 &&
    ["claim", "dispatch", "receive"].includes(segments[1] ?? "")
  );
}

function isLoopbackHttp(url: URL) {
  return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

function cookie(url: URL, value = "", maxAge = 0) {
  const secure = isLoopbackHttp(url) ? "" : "; Secure";
  return `${cookieName}=${value}; Path=${prefix}; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function readToken(request: Request) {
  const cookies = (request.headers.get("Cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(cookieName + "="));
  const token = cookies[0]?.slice(cookieName.length + 1);
  return cookies.length === 1 && token && tokenPattern.test(token) ? token : null;
}

function json(status: number, payload: unknown, sessionCookie?: string) {
  const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  if (sessionCookie) headers.set("Set-Cookie", sessionCookie);
  return Response.json(payload, { status, headers });
}

function unavailable(status = 502) {
  return json(status, { code: "SERVICE_UNAVAILABLE" });
}

/** Allow only approved access, setup and replenishment routes. Nest checks JWT validity and permissions. */
export async function wickProxy(request: Request, baseUrl: string): Promise<Response> {
  const url = new URL(request.url);
  const { method } = request;
  const { pathname } = url;
  if (!isAllowed(url, method)) return json(404, { code: "NOT_FOUND" });
  const origin = request.headers.get("Origin");
  if ((method !== "GET" || origin !== null) && origin !== url.origin) {
    return json(403, { code: "FORBIDDEN" });
  }
  const signedOut = () => json(200, { ok: true }, cookie(url));

  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return unavailable(503);
  }
  if (
    (base.protocol !== "https:" && !isLoopbackHttp(base)) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    !["", prefix].includes(base.pathname.replace(/\/+$/, "")) ||
    base.origin === url.origin
  ) {
    return unavailable(503);
  }

  const headers = new Headers({ Accept: "application/json" });
  if (!anonymous.includes(pathname)) {
    const token = readToken(request);
    if (!token && pathname === logout) return signedOut();
    if (!token) return json(401, { code: "UNAUTHENTICATED" });
    headers.set("Authorization", `Bearer ${token}`);
    const key = request.headers.get("Idempotency-Key");
    if (method === "POST" && key && pathname.startsWith(orders))
      headers.set("Idempotency-Key", key);
  }

  let body: string | null = null;
  if (method !== "GET" && pathname !== logout) {
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type") ?? "")) {
      return json(415, { code: "INVALID_INPUT" });
    }
    try {
      const payload: unknown = await request.json();
      const shape =
        pathname === login
          ? credentials
          : pathname === verify
            ? codeInput
            : pathname === reset
              ? passwordInput
              : pathname === choose
                ? z.strictObject({ locationId: z.uuid() })
                : undefined;
      body = JSON.stringify(shape ? shape.parse(payload) : payload);
    } catch {
      return json(400, { code: "INVALID_INPUT" });
    }
    headers.set("Content-Type", "application/json");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(base.origin + pathname + url.search, {
      method,
      body,
      headers,
      signal: controller.signal,
      redirect: "error",
      credentials: "omit",
    });
    if (pathname === logout && (response.ok || response.status === 401 || response.status === 403))
      return signedOut();
    if (response.status >= 500) return unavailable(response.status);
    if (response.status >= 300 && response.status < 400) return unavailable();
    if (response.status === 401) {
      // A late response for the previous user must not erase a newer login.
      // The browser expires the cookie on schedule. Explicit logout clears it immediately.
      return json(401, { code: "UNAUTHENTICATED" });
    }
    const payload: unknown = await response.json();
    if (!response.ok) {
      // Drop internal messages and submitted credentials.
      const error = z
        .object({
          code: z
            .string()
            .regex(/^[A-Z_]+$/)
            .optional(),
          currentStatus: z.string().optional(),
          currentVersion: z.number().int().positive().optional(),
        })
        .safeParse(payload);
      return json(response.status, error.success ? error.data : {});
    }
    if (pathname === login || pathname === reset) {
      const result = session.safeParse(payload);
      if (!result.success) return unavailable();
      const { accessToken, expiresIn } = result.data;
      return json(200, { ok: true }, cookie(url, accessToken, expiresIn));
    }
    return json(response.status, payload);
  } catch {
    return unavailable(controller.signal.aborted ? 504 : 502);
  } finally {
    clearTimeout(timeout);
  }
}
