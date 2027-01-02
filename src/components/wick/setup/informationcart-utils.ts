export type RegionKeyParts = {
  city: string;
  state: string;
};

export function normalizeKeyPart(value: string | null | undefined): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeStateCode(state: string | null | undefined): string {
  const normalized = normalizeKeyPart(state);
  if (!normalized) return "";
  if (/^[a-z]{2}$/.test(normalized)) return normalized;
  return normalized;
}

export function buildRegionKey(
  city: string | null | undefined,
  state: string | null | undefined,
): string {
  const cityPart = normalizeKeyPart(city);
  const statePart = normalizeStateCode(state);
  if (!cityPart || !statePart) return "";
  return `${cityPart}|${statePart}`;
}

export function isValidRegionKey(regionKey: string | null | undefined): regionKey is string {
  if (typeof regionKey !== "string") return false;
  const parts = regionKey.split("|");
  if (parts.length !== 2) return false;
  const [city, state] = parts;
  return Boolean(
    city && state && city === normalizeKeyPart(city) && state === normalizeStateCode(state),
  );
}

export function parseRegionKey(regionKey: string | null | undefined): RegionKeyParts | null {
  if (!isValidRegionKey(regionKey)) return null;
  const [city, state] = regionKey.split("|");
  return { city: city!, state: state! };
}
