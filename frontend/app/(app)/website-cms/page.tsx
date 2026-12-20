"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/page-header";
import { SectionCard, ErrorPanel } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Skeleton, EmptyState } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";

type CmsItem = { id?: string; _id?: string; kind: string; slug: string; title?: string; status?: string; order?: number; data?: Record<string, unknown> };
type ContactItem = { id?: string; _id?: string; reference?: string; fullName?: string; email?: string; enquiryType?: string; subject?: string; status?: string };
type AppItem = { id?: string; _id?: string; reference?: string; fullName?: string; email?: string; phone?: string; position?: string; status?: string };

const KINDS = [
  { value: "page", label: "Pages" },
  { value: "service", label: "Services" },
  { value: "blog", label: "Blog" },
  { value: "faq", label: "FAQs" },
  { value: "testimonial", label: "Testimonials" },
  { value: "partner", label: "Partners" },
  { value: "job", label: "Jobs" },
  { value: "legal", label: "Legal" },
];

const DEFAULTS: Record<string, Record<string, unknown>> = {
  page: { heroTitle:"", heroDescription:"", heroImage:"/images/hero-solar-farm.jpg", body:"" },
  service: { summary:"", description:"", image:"/images/solar-panels.jpg", featuresText:"One feature per line" },
  blog: { excerpt:"", category:"Company Updates", image:"/images/agri-field.jpg", body:"", author:"SunPhora Team" },
  faq: { category:"General", answer:"" },
  testimonial: { quote:"", authorRole:"", organization:"", approved:false },
  partner: { description:"", website:"", logo:"", category:"Technology Partners" },
  job: { department:"", type:"Full-time", location:"", description:"", requirements:"", responsibilities:"", active:true },
  legal: { body:"", effectiveDate:"", lastUpdated:"" },
};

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
  }
  function reset() { setSlug(""); setTitle(""); setStatus("DRAFT"); setOrder("0"); setDataText(JSON.stringify(DEFAULTS[kind] ?? {}, null, 2)); }

  const save = useMutation({
    mutationFn: async () => {
      let data: Record<string, unknown> = {};
      try { data = dataText.trim() ? JSON.parse(dataText) as Record<string, unknown> : {}; } catch { throw new Error("Data must be valid JSON"); }
      if (!slug.trim()) throw new Error("Slug is required");
      return api.post(`/website/admin/cms/${kind}`, { slug: slug.trim(), title: title.trim() || slug.trim(), status, order: Number(order||0), data });
    },
    onSuccess: () => { toast.success("Content saved"); qc.invalidateQueries({ queryKey: ["cms", kind] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.del(`/website/admin/cms/${kind}/${id}`),
    onSuccess: () => { toast.success("Content deleted"); reset(); qc.invalidateQueries({ queryKey: ["cms", kind] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const enquiries = useQuery({ queryKey: ["cms-contact"], queryFn: () => api.getWithMeta<ContactItem[]>("/website/admin/contact-enquiries", { limit: 10 }), enabled: kind === "page" });
  const apps = useQuery({ queryKey: ["cms-apps"], queryFn: () => api.getWithMeta<AppItem[]>("/website/admin/job-applications", { limit: 10 }), enabled: kind === "job" });

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <SectionCard title={`${KINDS.find(k=>k.value===kind)?.label || "Content"} entries`} description="Published entries can be consumed by public APIs. Draft entries remain private.">
          {list.isPending ? <div className="space-y-2">{Array.from({length:5}).map((_,i)=><Skeleton key={i} className="h-12 w-full" />)}</div> : list.isError ? <ErrorPanel error={list.error} onRetry={()=>list.refetch()} /> : (list.data||[]).length===0 ? <EmptyState icon={<span />} title="No entries yet" description="Create the first entry using the form." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead><tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500"><th className="px-3 py-2">Title</th><th className="px-3 py-2">Slug</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Order</th><th className="px-3 py-2 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-ink-100">
                  {(list.data||[]).map((item) => {
                    const id = String(item.id || item._id || item.slug);
                    return (
                      <tr key={id}>
                        <td className="px-3 py-2 font-medium text-ink-900">{item.title || item.slug}</td>
                        <td className="px-3 py-2 font-mono text-xs text-slate-500">{item.slug}</td>
                        <td className="px-3 py-2 text-xs text-slate-600">{item.status}</td>
                        <td className="px-3 py-2 text-xs text-slate-600">{item.order ?? 0}</td>
                        <td className="px-3 py-2 text-right"><div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={()=>edit(item)}>Edit</Button><Button size="sm" variant="danger" onClick={()=>{ if(confirm(`Delete ${item.title || item.slug}?`)) remove.mutate(id); }}>Delete</Button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Create / edit entry" description="Use JSON for structured fields. This keeps CMS flexible without adding a new editor dependency.">
          <div className="space-y-3">
            <Field label="Slug" htmlFor={`cmsSlug-${kind}`}><Input id={`cmsSlug-${kind}`} value={slug} onChange={e=>setSlug(e.target.value)} placeholder="home-hero" /></Field>
            <Field label="Title" htmlFor={`cmsTitle-${kind}`}><Input id={`cmsTitle-${kind}`} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Entry title" /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Status" htmlFor={`cmsStatus-${kind}`}><Select id={`cmsStatus-${kind}`} value={status} onChange={e=>setStatus(e.target.value)}><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></Select></Field>
              <Field label="Order" htmlFor={`cmsOrder-${kind}`}><Input id={`cmsOrder-${kind}`} type="number" value={order} onChange={e=>setOrder(e.target.value)} /></Field>
            </div>
            <Field label="Data (JSON)" htmlFor={`cmsData-${kind}`} hint="Keys depend on kind (heroTitle, body, image, summary, featuresText, category, etc.).">
              <Textarea id={`cmsData-${kind}`} value={dataText} onChange={e=>setDataText(e.target.value)} className="min-h-[260px] font-mono text-xs" />
            </Field>
            <div className="flex gap-2"><Button onClick={()=>save.mutate()} isLoading={save.isPending}>Save</Button><Button variant="secondary" onClick={reset}>New</Button></div>
          </div>
        </SectionCard>
      </div>

      {kind === "page" ? (
        <SectionCard title="Recent contact enquiries" description="Submitted from the public Contact Us page.">
          {enquiries.isPending ? <Skeleton className="h-20 w-full" /> : enquiries.isError ? <ErrorPanel error={enquiries.error} onRetry={()=>enquiries.refetch()} /> : (
            <div className="space-y-2">{(enquiries.data?.data ?? []).map((e)=>(
              <div key={String(e._id || e.id)} className="rounded-lg border border-ink-100 p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium text-ink-900">{e.fullName} <span className="text-slate-400">({e.reference})</span></p><span className="text-xs text-slate-500">{e.status}</span></div><p className="text-xs text-slate-500">{e.email} • {e.enquiryType}</p><p className="mt-1 text-slate-700">{e.subject}</p></div>
            ))}{((enquiries.data?.data ?? []).length===0) ? <p className="text-sm text-slate-500">No enquiries yet.</p> : null}</div>
          )}
        </SectionCard>
      ) : null}

      {kind === "job" ? (
        <SectionCard title="Recent job applications" description="Submitted from the public Careers page.">
          {apps.isPending ? <Skeleton className="h-20 w-full" /> : apps.isError ? <ErrorPanel error={apps.error} onRetry={()=>apps.refetch()} /> : (
            <div className="space-y-2">{(apps.data?.data ?? []).map((a)=>(
              <div key={String(a._id || a.id)} className="rounded-lg border border-ink-100 p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium text-ink-900">{a.fullName} <span className="text-slate-400">({a.reference})</span></p><span className="text-xs text-slate-500">{a.status}</span></div><p className="text-xs text-slate-500">{a.email} • {a.phone}</p><p className="mt-1 text-slate-700">{a.position}</p></div>
            ))}{((apps.data?.data ?? []).length===0) ? <p className="text-sm text-slate-500">No applications yet.</p> : null}</div>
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
      <PageHeader title="Website CMS" description="Manage public website content stored in the database. Super administrators can create, publish, unpublish, and remove content." />
      <Tabs tabs={KINDS} value={kind} onChange={setKind} className="w-fit" />
      <Editor key={kind} kind={kind} />
    </div>
  );
}
