import { SESSAO_EXEMPLO, type Sessao } from "../sessao";
import { INSUMOS_EXEMPLO } from "./seed";
import {
  setupError,
  type Cart,
  type Member,
  type SetupApi,
  type SetupData,
  type Purpose,
} from "./setup";
import type { Perfil } from "./types";

const locations = [
  ["024", "MASP", "Av. Paulista", "1578"],
  ["016", "Trianon", "Al. Santos", "1700"],
  ["008", "Consolação", "Av. Paulista", "2424"],
  ["039", "Brigadeiro", "Av. Paulista", "447"],
] as const;

function examples(): SetupData {
  return {
    carts: locations.map(([code, name, street, number]) => ({
      id: code,
      code,
      name,
      street,
      number,
      city: "São Paulo, SP",
      district: "Bela Vista",
      reference: "",
      active: true,
    })),
    supplies: INSUMOS_EXEMPLO.map(({ id, nome, unidadeMedida }) => {
      const [packaging = "", content = ""] = unidadeMedida.split(" de ");
      return { id, name: nome, packaging, content, active: true, minQuantity: 1, maxQuantity: 999 };
    }),
    members: [
      {
        id: "ana",
        userId: "ana",
        email: "ana@example.test",
        fullName: "Ana Souza",
        role: "manager",
        locationIds: [],
        status: "ACTIVE",
      },
      {
        id: "lucas",
        userId: "lucas",
        email: "lucas@example.test",
        fullName: "Lucas Alves",
        role: "operator",
        locationIds: ["024", "016"],
        status: "ACTIVE",
      },
      {
        id: "marta",
        userId: "marta",
        email: "marta@example.test",
        fullName: "Marta Reis",
        role: "operator",
        locationIds: [],
        status: "ACTIVE",
      },
      {
        id: "julia",
        userId: "julia",
        email: "julia@example.test",
        fullName: "Júlia Nunes",
        role: "operator",
        locationIds: ["024"],
        status: "INVITED",
      },
    ],
  };
}

export const demoPassword = "WickDemo24";
export const demoCode = "630824";

const normalize = (s: string) => s.trim().toLowerCase();
const display = (c: Cart) => "Carrinho " + c.code + " · " + c.name;
const address = (c: Cart) => [c.street, c.number].filter(Boolean).join(", ");
type Challenge = { code: string; expiresAt: string; purpose: Purpose; attempts: number };

// All demo edits and access checks stay in this page's memory. There is no account service here.
export function createDemoSetup() {
  const data = examples();
  const challenges = new Map<string, Challenge>();
  const credentials = new Map<string, Uint8Array>();
  const activated = new Set(data.members.filter((m) => m.status === "ACTIVE").map((m) => m.id));
  const selected: Record<Perfil, string> = { central: "ana", operador: "lucas" };
  const carts = new Map<string, string>();
  const labels = new Map(data.carts.map((c) => [display(c), c.id]));
  const initialExpiry = new Date(Date.now() + 900000).toISOString();
  for (const [id, purpose] of [
    ["julia", "activation"],
    ["lucas", "recovery"],
    ["ana", "recovery"],
  ] as const)
    challenges.set(id, { code: demoCode, purpose, expiresAt: initialExpiry, attempts: 0 });
  function memberFor(email: string) {
    return data.members.find((m) => normalize(m.email) === normalize(email));
  }
  function lookup(id: string) {
    const member = data.members.find((m) => m.id === id);
    if (!member) throw setupError(400);
    return member;
  }
  function check(email: string, code: string, purpose: Purpose) {
    const m = memberFor(email);
    const c = m && challenges.get(m.id);
    if (
      !m ||
      !c ||
      c.purpose !== purpose ||
      Date.parse(c.expiresAt) <= Date.now() ||
      c.attempts >= 5 ||
      m.status !== (purpose === "activation" ? "INVITED" : "ACTIVE")
    )
      return false;
    if (c.code !== code) {
      c.attempts++;
      return false;
    }
    return true;
  }
  async function fingerprint(password: string) {
    return new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password)),
    );
  }
  function enter(m: Member) {
    const profile = m.role === "operator" ? "operador" : "central";
    selected[profile] = m.id;
    return profile as Perfil;
  }
  function session(profile: Perfil): Sessao {
    const m = lookup(selected[profile]);
    const available = data.carts
      .filter((c) => c.active && m.locationIds.includes(c.id))
      .map((c) => ({ id: c.id, name: display(c), address: address(c) }));
    const location = available.find((l) => l.id === carts.get(m.id)) ?? available[0];
    return {
      ...SESSAO_EXEMPLO[profile],
      userId: m.userId,
      nome: m.fullName,
      canManageSetup: m.role === "manager",
      locations: available,
      locationId: location?.id ?? null,
      local: location?.name ?? (profile === "central" ? "Central" : ""),
      endereco: location?.address ?? null,
    };
  }
  function save<T extends { id: string }>(list: T[], value: T, exists: boolean) {
    const index = list.findIndex((e) => e.id === value.id);
    if (exists && index < 0) throw setupError(400);
    if (index < 0) list.push(value);
    else list[index] = value;
    return structuredClone(value);
  }
  const setup: SetupApi = {
    read: async () => structuredClone(data),
    async saveCart(input) {
      if (data.carts.some((c) => c.id !== input.id && normalize(c.code) === normalize(input.code)))
        throw setupError(409);
      const result = save(
        data.carts,
        { ...input, id: input.id ?? crypto.randomUUID() },
        !!input.id,
      );
      labels.set(display(result), result.id);
      return result;
    },
    async saveSupply(input) {
      if (input.minQuantity < 1 || input.maxQuantity > 999 || input.minQuantity > input.maxQuantity)
        throw setupError(400);
      return save(data.supplies, { ...input, id: input.id ?? crypto.randomUUID() }, !!input.id);
    },
    async saveMember(input) {
      const previous = input.id ? lookup(input.id) : null;
      if (
        previous?.id === selected.central ||
        (previous && normalize(previous.email) !== normalize(input.email))
      )
        throw setupError(403);
      const known = memberFor(input.email);
      if (known && known.id !== input.id) throw setupError(409);
      if (previous?.status === "INVITED" && input.status === "ACTIVE") throw setupError(403);
      if (input.locationIds.some((id) => !data.carts.some((c) => c.id === id && c.active)))
        throw setupError(400);
      const id = input.id ?? crypto.randomUUID();
      challenges.delete(id);
      return save(
        data.members,
        {
          ...input,
          id,
          userId: previous?.userId ?? id,
          status:
            previous && (input.status !== "ACTIVE" || activated.has(id)) ? input.status : "INVITED",
        },
        !!input.id,
      );
    },
    async issueCode(id, purpose) {
      const m = lookup(id);
      if (id === selected.central || m.status !== (purpose === "activation" ? "INVITED" : "ACTIVE"))
        throw setupError(403);
      const code = String((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 1000000).padStart(
        6,
        "0",
      );
      const expiresAt = new Date(Date.now() + 900000).toISOString();
      challenges.set(id, { purpose, code, expiresAt, attempts: 0 });
      return { code, expiresAt };
    },
  };
  return {
    setup,
    session,
    check,
    hasSampleCode(email: string, purpose: Purpose) {
      const m = memberFor(email);
      const c = m && challenges.get(m.id);
      return (
        c?.code === demoCode &&
        c.purpose === purpose &&
        c.attempts < 5 &&
        Date.parse(c.expiresAt) > Date.now()
      );
    },
    active(profile: Perfil) {
      const m = lookup(selected[profile]);
      return m.status === "ACTIVE" && (m.role === "operator") === (profile === "operador");
    },
    choose(id: string) {
      if (!session("operador").locations?.some((l) => l.id === id)) return false;
      carts.set(selected.operador, id);
      return true;
    },
    catalog: () =>
      data.supplies
        .filter((s) => s.active)
        .map((s) => ({
          id: s.id,
          nome: s.name,
          unidadeMedida: [s.packaging, s.content].filter(Boolean).join(" de "),
          minQuantity: s.minQuantity,
          maxQuantity: s.maxQuantity,
        })),
    cart(label: string) {
      const cart = data.carts.find((c) => c.id === labels.get(label));
      if (cart)
        return { locationId: cart.id, local: display(cart), locationAddress: address(cart) };
      return undefined;
    },
    async login(email: string, password: string) {
      const m = memberFor(email);
      if (!m || m.status !== "ACTIVE") return null;
      const hash = credentials.get(m.id);
      const bytes = await fingerprint(password);
      if (hash ? !hash.every((n, i) => n === bytes[i]) : password !== demoPassword) return null;
      return enter(m);
    },
    async reset(email: string, code: string, purpose: Purpose, password: string) {
      const hash = await fingerprint(password);
      if (!check(email, code, purpose)) return null;
      const m = memberFor(email)!;
      challenges.delete(m.id);
      credentials.set(m.id, hash);
      activated.add(m.id);
      m.status = "ACTIVE";
      return enter(m);
    },
  };
}
export const demoOperation = createDemoSetup();
export const demoSetup = demoOperation.setup;
