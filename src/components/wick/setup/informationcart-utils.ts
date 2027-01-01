export function normalizeKeyPart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildRegionKey(city: string, state: string): string {
  return `${normalizeKeyPart(city)}|${normalizeKeyPart(state)}`;
}
