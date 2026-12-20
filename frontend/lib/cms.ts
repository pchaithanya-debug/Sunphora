export type CmsEntry = { id?: string; _id?: string; kind: string; slug: string; title?: string; status?: string; order?: number; data?: Record<string, unknown> };

function apiBase() {
  const pub = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (pub) return `${pub}/api/v1`;
  const origin = process.env.SUNPHORA_API_ORIGIN?.trim().replace(/\/+$/, "");
  if (origin) return `${origin}/api/v1`;
  if (typeof window !== "undefined") return "/api/v1";
  return "http://127.0.0.1:4000/api/v1";
}

export async function getCmsList(kind: string): Promise<CmsEntry[]> {
  try {
    const res = await fetch(`${apiBase()}/website/public/${encodeURIComponent(kind)}`, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json?.data) ? json.data as CmsEntry[] : [];
  } catch {
    return [];
  }
}

export async function getCmsBySlug(kind: string, slug: string): Promise<CmsEntry | null> {
  try {
    const res = await fetch(`${apiBase()}/website/public/${encodeURIComponent(kind)}/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    const json = await res.json();
    return (json?.data as CmsEntry) ?? null;
  } catch {
    return null;
  }
}

export function asText(v: unknown, fallback = ""): string { return typeof v === "string" && v.trim() ? v : fallback; }
export function asStringArray(v: unknown): string[] { return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : []; }
