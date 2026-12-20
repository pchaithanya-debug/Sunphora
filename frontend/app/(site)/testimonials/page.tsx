import { PageHero, Section } from "@/components/site/site-shell";
import { getCmsList, asText } from "@/lib/cms";

export const revalidate = 60;

export default async function TestimonialsPage() {
  const cms = await getCmsList("testimonial");
  return (
    <>
      <PageHero eyebrow="Testimonials" title="Real Experiences. Meaningful Progress." description="We believe the value of technology is best understood through the experiences of the people who use it. This section brings together genuine feedback and experiences from our customers and collaborators." image="/images/sustainability.jpg" />
      <Section eyebrow="Customer stories" title={cms.length ? "What People Say" : "Customer Stories Are Coming Soon"} description={cms.length ? "Genuine feedback shared by approved customers and collaborators." : "SunPhora will publish only verified, approved feedback from real customers and collaborators."}>
        {cms.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {cms.map((t)=>{ const d=t.data??{}; const image=asText(d.image); const quote=asText(d.quote, asText(d.body)); const role=asText(d.authorRole, asText(d.role)); const org=asText(d.organization); return (
              <div key={t.slug} className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
                <div className="flex items-center gap-3">
                  {image ? <img src={image} alt={asText(t.title,"Customer")} className="h-12 w-12 rounded-full object-cover" /> : <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">{asText(t.title,"C").slice(0,1)}</div>}
                  <div><p className="text-sm font-semibold text-ink-900">{asText(t.title,"Customer")}</p><p className="text-xs text-slate-500">{role}{org ? `, ${org}` : ""}</p></div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">“{quote}”</p>
              </div>
            );})}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-ink-300 bg-canvas p-10 text-center">
            <p className="text-base font-medium text-ink-900">No testimonials published yet.</p>
            <p className="mt-2 text-sm text-slate-600">We do not publish fabricated reviews or ratings. Genuine experiences will be shared here when available.</p>
          </div>
        )}
      </Section>
    </>
  );
}
