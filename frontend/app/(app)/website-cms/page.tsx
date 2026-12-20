"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, isApiError } from "@/lib/api";
import { BLOG_POSTS, FAQS, SERVICES } from "@/lib/site-content";
import { PageHeader } from "@/components/page-header";
import { SectionCard, ErrorPanel } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Skeleton, EmptyState } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";

type CmsItem = { id?: string; _id?: string; kind: string; slug: string; title?: string; status?: string; order?: number; data?: Record<string, unknown> };
type ContactItem = { id?: string; _id?: string; reference?: string; fullName?: string; email?: string; phone?: string; enquiryType?: string; subject?: string; message?: string; status?: string; createdAt?: string };
type AppItem = { id?: string; _id?: string; reference?: string; fullName?: string; email?: string; phone?: string; position?: string; status?: string; resumeOriginalName?: string; resumeStoredName?: string; coverLetter?: string; createdAt?: string };
type MediaItem = { id?: string; _id?: string; originalName?: string; url?: string; mimeType?: string; size?: number; visibility?: string; createdAt?: string };

const KINDS = [
  { value: "page", label: "Pages" },
  { value: "service", label: "Services" },
  { value: "blog", label: "Blog" },
  { value: "faq", label: "FAQs" },
  { value: "testimonial", label: "Testimonials" },
  { value: "partner", label: "Partners" },
  { value: "job", label: "Jobs" },
  { value: "legal", label: "Legal" },
  { value: "nav", label: "Navigation" },
  { value: "footer", label: "Footer" },
];

const DEFAULTS: Record<string, Record<string, unknown>> = {
  page: { heroTitle: "", heroDescription: "", heroImage: "/images/hero-solar-farm.jpg", body: "" },
  service: { summary: "", description: "", image: "/images/solar-panels.jpg", features: ["Feature one", "Feature two"] },
  blog: { excerpt: "", category: "Company Updates", image: "/images/agri-field.jpg", body: "Paragraph 1\n\nParagraph 2", author: "SunPhora Team", publishedAt: "2026-01-01" },
  faq: { question: "", answer: "", category: "General" },
  testimonial: { quote: "", authorRole: "", organization: "", image: "" },
  partner: { description: "", website: "https://", logo: "", category: "Technology Partners" },
  job: { department: "", type: "Full-time", location: "", description: "", requirements: "Requirement one\nRequirement two", responsibilities: "Responsibility one\nResponsibility two", active: true },
  legal: { description: "", body: "Section heading\nWrite content here.", effectiveDate: "2026-01-01", lastUpdated: "2026-01-01" },
  nav: { label: "Home", href: "/", order: 0 },
  footer: { section: "Company", label: "About", href: "/about" },
};

type DefaultEntry = { slug: string; title: string; status: "PUBLISHED"; order: number; data: Record<string, unknown> };

const DEFAULT_ENTRIES: Partial<Record<string, DefaultEntry[]>> = {
  faq: FAQS.map((f, i) => ({
    slug: f.q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80) || `faq-${i + 1}`,
    title: f.q, status: "PUBLISHED", order: i + 1,
    data: { question: f.q, answer: f.a, category: f.category },
  })),
  blog: BLOG_POSTS.map((p, i) => ({
    slug: p.slug, title: p.title, status: "PUBLISHED", order: i + 1,
    data: { excerpt: p.excerpt, category: p.category, image: p.image, body: p.body.join("\n\n"), author: p.author, publishedAt: p.date },
  })),
  service: SERVICES.map((sv, i) => ({
    slug: sv.slug, title: sv.title, status: "PUBLISHED", order: i + 1,
    data: { summary: sv.summary, description: sv.details, image: sv.image, features: sv.features },
  })),
};

const GUIDES: Record<string, { intro: string; slug: string; title: string; data: string; image?: string; example: string }> = {
  page: { intro: "Page entries control hero/content blocks for main website pages.", slug: "Use: home, about, services, blog, careers, contact, clients-partners, testimonials, faqs, privacy-policy, terms-of-service.", title: "Page name shown in admin (e.g. About Page).", data: "Set heroTitle, heroDescription, heroImage (image path/URL), and body text.", image: "heroImage should be a local path like /images/hero-solar-farm.jpg or an uploaded media URL.", example: '{"heroTitle":"About SunPhora","heroDescription":"Short intro","heroImage":"/images/hero-solar-farm.jpg","body":"Paragraph text"}' },
  service: { intro: "Each entry appears as a service/solution card on the Services page. Load defaults first if you want to edit the existing services.", slug: "Short unique key, e.g. solar-cold-storage (used in URL/hash).", title: "Service name shown to users (e.g. Solar Cold Storage Management).", data: "summary = short card text, description = full detail, features = list of points.", image: "image should be /images/... or an uploaded media URL. Copy URL from Media library.", example: '{"summary":"Short summary","description":"Full description","image":"/images/solar-panels.jpg","features":["Feature 1","Feature 2"]}' },
  blog: { intro: "Blog posts shown on Blog page and detail pages. If you publish CMS blog posts, only published CMS posts are shown (load defaults first to keep existing posts editable).", slug: "URL-friendly post key, e.g. how-solar-helps-farmers.", title: "Blog post headline.", data: "excerpt = short preview, body = full article (use \\n\\n for new paragraph), publishedAt = YYYY-MM-DD.", image: "image is the cover image path/URL shown on blog cards and post page.", example: '{"excerpt":"Short preview","category":"Solar Energy","image":"/images/agri-field.jpg","body":"Paragraph 1\\n\\nParagraph 2","author":"SunPhora Team","publishedAt":"2026-04-20"}' },
  faq: { intro: "FAQs shown on the public FAQs page. If you publish any CMS FAQ, only published CMS FAQs are shown. Use 'Load defaults' to import existing FAQs so you can edit/delete/reframe them.", slug: "Unique key, e.g. what-is-sunphora.", title: "The question users will see.", data: "answer = full answer text, category = group name (General/Infrastructure/Maintenance/Financial Services/Account and Support).", example: '{"question":"What is SunPhora?","answer":"SunPhora is...","category":"General"}' },
  testimonial: { intro: "Customer testimonials shown on Testimonials page. Only publish real, approved feedback.", slug: "Unique key, e.g. farmer-rajesh-2026.", title: "Person/customer name.", data: "quote = testimonial text, authorRole = role/title, organization = company/farm name.", image: "image is optional profile photo URL/path.", example: '{"quote":"SunPhora helped us...","authorRole":"Farm Owner","organization":"Green Fields","image":"/images/farmer-digital.jpg"}' },
  partner: { intro: "Partners/clients shown on Clients & Partners page.", slug: "Unique key, e.g. partner-abc.", title: "Partner/client name.", data: "description = short text, website = link, category = group label.", image: "logo = logo image URL/path. Upload logo in Media library, then copy URL here.", example: '{"description":"Partner description","website":"https://example.com","logo":"/uploads/public/logo.png","category":"Technology Partners"}' },
  job: { intro: "Job openings shown on Careers page. Set active false to hide a role.", slug: "Unique key, e.g. field-technician.", title: "Job title (e.g. Field Technician).", data: "Fill department/type/location/description. requirements and responsibilities can be text lines.", example: '{"department":"Operations","type":"Full-time","location":"Nagpur","description":"Role summary","requirements":"Req 1\\nReq 2","responsibilities":"Resp 1\\nResp 2","active":true}' },
  legal: { intro: "Legal page content (Privacy Policy / Terms).", slug: "Use: privacy-policy or terms-of-service.", title: "Page title.", data: "body = full page content (plain text). effectiveDate/lastUpdated = YYYY-MM-DD.", example: '{"description":"Short intro","body":"Full policy text...","effectiveDate":"2026-01-01","lastUpdated":"2026-04-20"}' },
  nav: { intro: "Navigation links (advanced). Publish the full set you want; published nav entries replace defaults.", slug: "Unique key, e.g. home-link.", title: "Label shown in menu.", data: "label = menu text, href = link path, order = position number.", example: '{"label":"About","href":"/about","order":2}' },
  footer: { intro: "Footer links (advanced). Publish the full set you want; published footer entries replace defaults.", slug: "Unique key, e.g. footer-about.", title: "Link label.", data: "section = Company/Resources/Legal & Contact, label = text, href = path/URL.", example: '{"section":"Company","label":"About Us","href":"/about"}' },
};

async function toDataUrl(file: File): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function errMsg(e: unknown) { return isApiError(e) ? e.message : (e instanceof Error ? e.message : "Something went wrong"); }

function GuideBox({ kind }: { kind: string }) {
  const g = GUIDES[kind];
  if (!g) return null;
  return (
    <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4 text-sm text-slate-700">
      <p className="font-semibold text-ink-900">How to manage {KINDS.find(k => k.value === kind)?.label || "this section"}</p>
      <p className="mt-1 text-slate-600">{g.intro}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg bg-white/80 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Slug</p><p className="mt-1 text-xs leading-relaxed text-slate-600">{g.slug}</p></div>
        <div className="rounded-lg bg-white/80 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Title</p><p className="mt-1 text-xs leading-relaxed text-slate-600">{g.title}</p></div>
        <div className="rounded-lg bg-white/80 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Data (JSON)</p><p className="mt-1 text-xs leading-relaxed text-slate-600">{g.data}</p></div>
        <div className="rounded-lg bg-white/80 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Images</p><p className="mt-1 text-xs leading-relaxed text-slate-600">{g.image || "This section usually does not need an image. If needed, upload in Media library and paste the URL."}</p></div>
      </div>
      <details className="mt-3 rounded-lg bg-white/80 p-3">
        <summary className="cursor-pointer text-xs font-semibold text-brand-700">Show example JSON</summary>
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-600">{g.example}</pre>
      </details>
    </div>
  );
}

function Editor({ kind }: { kind: string }) {
  const qc = useQueryClient();
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [order, setOrder] = useState("0");
  const [dataText, setDataText] = useState(JSON.stringify(DEFAULTS[kind] ?? {}, null, 2));

  const list = useQuery({ queryKey: ["cms", kind], queryFn: () => api.get<CmsItem[]>(`/website/admin/cms/${kind}`) });

  function edit(item: CmsItem) {
    setSlug(item.slug || "");
    setTitle(item.title || "");
    setStatus(item.status || "DRAFT");
    setOrder(String(item.order ?? 0));
    setDataText(JSON.stringify(item.data ?? {}, null, 2));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function reset() { setSlug(""); setTitle(""); setStatus("DRAFT"); setOrder("0"); setDataText(JSON.stringify(DEFAULTS[kind] ?? {}, null, 2)); }

  const save = useMutation({
    mutationFn: async () => {
      let data: Record<string, unknown> = {};
      try { data = dataText.trim() ? JSON.parse(dataText) as Record<string, unknown> : {}; } catch { throw new Error("Data must be valid JSON"); }
      if (!slug.trim()) throw new Error("Slug is required");
      return api.post(`/website/admin/cms/${kind}`, { slug: slug.trim(), title: title.trim() || slug.trim(), status, order: Number(order || 0), data });
    },
    onSuccess: () => { toast.success("Content saved"); qc.invalidateQueries({ queryKey: ["cms", kind] }); },
    onError: (e: unknown) => toast.error(errMsg(e)),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.del(`/website/admin/cms/${kind}/${id}`),
    onSuccess: () => { toast.success("Content deleted"); reset(); qc.invalidateQueries({ queryKey: ["cms", kind] }); },
    onError: (e: unknown) => toast.error(errMsg(e)),
  });

  const importDefaults = useMutation({
    mutationFn: async () => {
      const entries = DEFAULT_ENTRIES[kind] || [];
      if (entries.length === 0) throw new Error("No built-in defaults for this section");
      for (const entry of entries) await api.post(`/website/admin/cms/${kind}`, entry);
      return entries.length;
    },
    onSuccess: (count) => { toast.success(`Imported ${count} default entries. You can now edit, delete, or reorder them.`); qc.invalidateQueries({ queryKey: ["cms", kind] }); },
    onError: (e: unknown) => toast.error(errMsg(e)),
  });

  const unloadDefaults = useMutation({
    mutationFn: async () => {
      const defaults = DEFAULT_ENTRIES[kind] || [];
      const existing = (list.data || []) as CmsItem[];
      const defaultSlugs = new Set(defaults.map((d) => d.slug));
      const targets = existing.filter((item) => defaultSlugs.has(item.slug));
      if (targets.length === 0) throw new Error("No loaded default entries found for this section");
      for (const item of targets) {
        const id = String(item.id || item._id || "");
        if (id) await api.del(`/website/admin/cms/${kind}/${id}`);
      }
      return targets.length;
    },
    onSuccess: (count) => { toast.success(`Removed ${count} default CMS entries. Built-in fallback content will show until you publish new CMS entries.`); reset(); qc.invalidateQueries({ queryKey: ["cms", kind] }); },
    onError: (e: unknown) => toast.error(errMsg(e)),
  });

  const enquiries = useQuery({ queryKey: ["cms-contact"], queryFn: () => api.getWithMeta<ContactItem[]>("/website/admin/contact-enquiries", { limit: 20 }), enabled: kind === "page" });
  const apps = useQuery({ queryKey: ["cms-apps"], queryFn: () => api.getWithMeta<AppItem[]>("/website/admin/job-applications", { limit: 20 }), enabled: kind === "job" });
  const media = useQuery({ queryKey: ["cms-media"], queryFn: () => api.getWithMeta<MediaItem[]>("/website/admin/media", { limit: 30 }) });

  const updateContact = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => api.patch(`/website/admin/contact-enquiries/${id}`, { status }),
    onSuccess: () => { toast.success("Enquiry updated"); qc.invalidateQueries({ queryKey: ["cms-contact"] }); },
    onError: (e: unknown) => toast.error(errMsg(e)),
  });
  const updateApp = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => api.patch(`/website/admin/job-applications/${id}`, { status }),
    onSuccess: () => { toast.success("Application updated"); qc.invalidateQueries({ queryKey: ["cms-apps"] }); },
    onError: (e: unknown) => toast.error(errMsg(e)),
  });
  const uploadMedia = useMutation({
    mutationFn: async (file: File) => {
      const dataBase64 = await toDataUrl(file);
      return api.post("/website/admin/media", { fileName: file.name, mimeType: file.type, dataBase64, visibility: "PUBLIC", altText: file.name.replace(/\.[^.]+$/, "") });
    },
    onSuccess: () => { toast.success("Media uploaded"); qc.invalidateQueries({ queryKey: ["cms-media"] }); },
    onError: (e: unknown) => toast.error(errMsg(e)),
  });
  const removeMedia = useMutation({
    mutationFn: async (id: string) => api.del(`/website/admin/media/${id}`),
    onSuccess: () => { toast.success("Media deleted"); qc.invalidateQueries({ queryKey: ["cms-media"] }); },
    onError: (e: unknown) => toast.error(errMsg(e)),
  });

  async function downloadResume(id: string, name?: string) {
    try {
      const base = (process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "") || "");
      const urlBase = base ? `${base}/api/v1` : "/api/v1";
      const res = await fetch(`${urlBase}/website/admin/job-applications/${id}/resume`, { credentials: "include" });
      if (!res.ok) throw new Error("Unable to download resume");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = name || "resume"; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (e) { toast.error(errMsg(e)); }
  }

  const guide = GUIDES[kind];
  const defaultCount = DEFAULT_ENTRIES[kind]?.length || 0;
  const existingDefaultCount = ((list.data || []) as CmsItem[]).filter((item) => new Set((DEFAULT_ENTRIES[kind] || []).map((d) => d.slug)).has(item.slug)).length;

  return (
    <div className="space-y-4">
      <GuideBox kind={kind} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <SectionCard
          title={`${KINDS.find(k => k.value === kind)?.label || "Content"} entries`}
          description="Published entries appear on the public website. Draft/archived stay hidden. Public pages refresh within about 60 seconds."
          action={defaultCount ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" isLoading={importDefaults.isPending} onClick={() => { if (confirm(`Import ${defaultCount} built-in default entries into CMS? Existing same-slug entries will be updated.`)) importDefaults.mutate(); }}>Load defaults</Button>
              <Button size="sm" variant="ghost" isLoading={unloadDefaults.isPending} onClick={() => { if (confirm("Remove default CMS entries for this section? This deletes CMS entries whose slugs match built-in defaults.")) unloadDefaults.mutate(); }}>Unload defaults</Button>
            </div>
          ) : undefined}
        >
          {defaultCount ? <p className="mb-3 text-xs text-slate-500">Built-in defaults available: {defaultCount}. Loaded in CMS: {existingDefaultCount}. "Load defaults" imports them for editing. "Unload defaults" removes those imported default entries (built-in fallback will show if no published CMS entries remain).</p> : null}
          {list.isPending ? <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div> : list.isError ? <ErrorPanel error={list.error} onRetry={() => list.refetch()} /> : (list.data || []).length === 0 ? <EmptyState icon={<span />} title="No CMS entries yet" description={defaultCount ? "The website is currently showing built-in default content. Load defaults to import them into CMS so you can edit, reorder, publish/unpublish, or delete each one." : "Create the first entry using the form. Static fallback content may show until a published entry exists."} action={(defaultCount ? <Button size="sm" onClick={() => importDefaults.mutate()} isLoading={importDefaults.isPending}>Load default entries</Button> : undefined)} /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead><tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500"><th className="px-3 py-2">Title</th><th className="px-3 py-2">Slug</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Order</th><th className="px-3 py-2 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-ink-100">
                  {(list.data || []).map((item) => {
                    const id = String(item.id || item._id || item.slug);
                    return (
                      <tr key={id} className="align-middle">
                        <td className="px-3 py-3 font-medium text-ink-900">{item.title || item.slug}</td>
                        <td className="px-3 py-3 font-mono text-xs text-slate-500">{item.slug}</td>
                        <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${item.status === "PUBLISHED" ? "bg-brand-50 text-brand-700" : item.status === "ARCHIVED" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700"}`}>{item.status || "DRAFT"}</span></td>
                        <td className="px-3 py-3 text-xs text-slate-600">{item.order ?? 0}</td>
                        <td className="px-3 py-3 text-right"><div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={() => edit(item)}>Edit</Button><Button size="sm" variant="danger" onClick={() => { if (confirm(`Delete "${item.title || item.slug}"?`)) remove.mutate(id); }}>Delete</Button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Create / edit entry" description="Fill fields, set status, then Save. Use Published to show on the live website.">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Slug (unique key)" htmlFor={`cmsSlug-${kind}`} hint={guide?.slug || "Unique key for this entry."}><Input id={`cmsSlug-${kind}`} value={slug} onChange={e => setSlug(e.target.value)} placeholder={kind === "faq" ? "what-is-sunphora" : kind === "blog" ? "my-post-slug" : "unique-slug"} /></Field>
              <Field label="Title" htmlFor={`cmsTitle-${kind}`} hint={guide?.title || "Display title."}><Input id={`cmsTitle-${kind}`} value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === "faq" ? "What is SunPhora?" : "Entry title"} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Status" htmlFor={`cmsStatus-${kind}`} hint="Draft = hidden, Published = visible on website, Archived = hidden."><Select id={`cmsStatus-${kind}`} value={status} onChange={e => setStatus(e.target.value)}><option value="DRAFT">Draft (hidden)</option><option value="PUBLISHED">Published (live)</option><option value="ARCHIVED">Archived (hidden)</option></Select></Field>
              <Field label="Order" htmlFor={`cmsOrder-${kind}`} hint="Lower number shows first (0, 1, 2...)."><Input id={`cmsOrder-${kind}`} type="number" value={order} onChange={e => setOrder(e.target.value)} /></Field>
            </div>
            <Field label="Data (JSON content)" htmlFor={`cmsData-${kind}`} hint={guide?.data || "Content fields for this entry."}>
              <Textarea id={`cmsData-${kind}`} value={dataText} onChange={e => setDataText(e.target.value)} className="min-h-[260px] font-mono text-xs leading-relaxed" />
            </Field>
            <div className="rounded-lg border border-ink-100 bg-canvas px-3 py-2 text-xs text-slate-600">
              <p className="font-medium text-ink-900">Image tip</p>
              <p className="mt-1">{guide?.image || "Upload an image in Media library below, click Copy URL, then paste that URL into the image/logo field in JSON."} You can also use local static images like <span className="font-mono">/images/hero-solar-farm.jpg</span>.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => save.mutate()} isLoading={save.isPending}>Save entry</Button>
              <Button variant="secondary" onClick={reset}>Clear form</Button>
              <span className="text-xs text-slate-500">After publish, wait ~60s or refresh the public page.</span>
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Media library (images)" description="Upload images here, then copy the URL into a CMS image/logo/heroImage field. Files are stored on the server.">
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-ink-200 bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-ink-900">Upload an image</p>
              <p className="mt-1 text-xs text-slate-500">Allowed: PNG, JPG, WEBP, GIF. After upload, use "Copy URL" and paste it in JSON (e.g. image, heroImage, logo).</p>
            </div>
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadMedia.mutate(f); e.currentTarget.value = ""; }} className="block w-full max-w-xs text-sm" />
          </div>
          {uploadMedia.isPending ? <p className="text-xs text-slate-500">Uploading...</p> : null}
          {media.isPending ? <Skeleton className="h-20 w-full" /> : media.isError ? <ErrorPanel error={media.error} onRetry={() => media.refetch()} /> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {(media.data?.data ?? []).map((m) => {
                const id = String(m.id || m._id || "");
                return (
                  <div key={id} className="rounded-xl border border-ink-100 bg-white p-3">
                    {m.url ? <img src={m.url} alt={m.originalName || "media"} className="h-28 w-full rounded-lg bg-ink-50 object-cover" /> : <div className="h-28 w-full rounded-lg bg-ink-50" />}
                    <p className="mt-2 truncate text-xs font-medium text-ink-900" title={m.originalName || ""}>{m.originalName || "Image"}</p>
                    <p className="truncate text-[11px] text-slate-500" title={m.url || ""}>{m.url || ""}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard.writeText(m.url || ""); toast.success("Image URL copied"); }}>Copy URL</Button>
                      <Button size="sm" variant="danger" onClick={() => { if (confirm("Delete this media file?")) removeMedia.mutate(id); }}>Delete</Button>
                    </div>
                  </div>
                );
              })}
              {(media.data?.data ?? []).length === 0 ? <p className="text-sm text-slate-500">No media uploaded yet.</p> : null}
            </div>
          )}
        </div>
      </SectionCard>

      {kind === "page" ? (
        <SectionCard title="Contact enquiries" description="Submitted from the public Contact Us page. Update status as your team handles each enquiry.">
          {enquiries.isPending ? <Skeleton className="h-20 w-full" /> : enquiries.isError ? <ErrorPanel error={enquiries.error} onRetry={() => enquiries.refetch()} /> : (
            <div className="space-y-3">{(enquiries.data?.data ?? []).map((e) => {
              const id = String(e._id || e.id || "");
              return (
                <div key={id} className="rounded-xl border border-ink-100 bg-white p-4 text-sm">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-medium text-ink-900">{e.fullName} <span className="font-normal text-slate-400">({e.reference})</span></p>
                      <p className="mt-0.5 text-xs text-slate-500">{e.email}{e.phone ? ` | ${e.phone}` : ""} | {e.enquiryType}</p>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-600"><span>Status</span><select className="rounded-md border border-ink-200 px-2 py-1.5 text-xs" value={e.status || "NEW"} onChange={(ev) => updateContact.mutate({ id, status: ev.target.value })}>{["NEW", "IN_REVIEW", "IN_PROGRESS", "RESPONDED", "RESOLVED", "CLOSED"].map(s => <option key={s} value={s}>{s}</option>)}</select></label>
                  </div>
                  <p className="mt-2 font-medium text-slate-800">{e.subject}</p>
                  {e.message ? <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">{e.message}</p> : null}
                </div>
              );
            })}{((enquiries.data?.data ?? []).length === 0) ? <p className="text-sm text-slate-500">No enquiries yet.</p> : null}</div>
          )}
        </SectionCard>
      ) : null}

      {kind === "job" ? (
        <SectionCard title="Job applications" description="Submitted from the public Careers page. Review details, download resume, and update status.">
          {apps.isPending ? <Skeleton className="h-20 w-full" /> : apps.isError ? <ErrorPanel error={apps.error} onRetry={() => apps.refetch()} /> : (
            <div className="space-y-3">{(apps.data?.data ?? []).map((a) => {
              const id = String(a._id || a.id || "");
              return (
                <div key={id} className="rounded-xl border border-ink-100 bg-white p-4 text-sm">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-medium text-ink-900">{a.fullName} <span className="font-normal text-slate-400">({a.reference})</span></p>
                      <p className="mt-0.5 text-xs text-slate-500">{a.email} | {a.phone}</p>
                      <p className="mt-1 text-slate-700">{a.position}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {a.resumeStoredName ? <Button size="sm" variant="secondary" onClick={() => downloadResume(id, a.resumeOriginalName || "resume")}>Download resume</Button> : <span className="text-xs text-slate-400">No resume</span>}
                      <label className="flex items-center gap-2 text-xs text-slate-600"><span>Status</span><select className="rounded-md border border-ink-200 px-2 py-1.5 text-xs" value={a.status || "NEW"} onChange={(ev) => updateApp.mutate({ id, status: ev.target.value })}>{["NEW", "REVIEWING", "SHORTLISTED", "REJECTED", "CLOSED"].map(s => <option key={s} value={s}>{s}</option>)}</select></label>
                    </div>
                  </div>
                  {a.coverLetter ? <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-600">{a.coverLetter}</p> : null}
                </div>
              );
            })}{((apps.data?.data ?? []).length === 0) ? <p className="text-sm text-slate-500">No applications yet.</p> : null}</div>
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}

export default function WebsiteCmsPage() {
  const [kind, setKind] = useState("page");
  return (
    <div className="space-y-5">
      <PageHeader title="Website CMS" description="Manage public website content, images, enquiries, and career applications. Save content as Draft to hide it, or Published to show it on the live website." />
      <div className="rounded-xl border border-ink-100 bg-white px-4 py-3 text-sm text-slate-600">
        <p className="font-medium text-ink-900">Quick steps</p>
        <p className="mt-1">1) Pick a section tab. 2) Load defaults (if available) to make existing website items editable. 3) Edit/Create an entry and set Status to <span className="font-medium text-brand-700">Published</span>. 4) For images, upload in Media library and copy the URL into JSON. 5) Check the public page after ~60 seconds.</p>
      </div>
      <Tabs tabs={KINDS} value={kind} onChange={setKind} className="w-fit" />
      <Editor key={kind} kind={kind} />
    </div>
  );
}
