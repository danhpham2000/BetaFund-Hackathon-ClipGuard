export function slugify(value: string | null | undefined): string {
  const normalized = String(value ?? "");
  return normalized
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export function createEntityCode(
  prefix: string,
  seed: string | null | undefined,
): string {
  const base = slugify(seed) || prefix;
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${base}_${suffix}`.slice(0, 63);
}

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

export function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2);
}
