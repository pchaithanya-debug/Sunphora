import Link from "next/link";
import { PageHero, Section } from "@/components/site/site-shell";
import { SERVICES } from "@/lib/site-content";
import { Button } from "@/components/ui/button";
import { getCmsList, asText, asStringArray } from "@/lib/cms";

export const revalidate = 60;

export default async function ServicesPage() {
  const cms = await getCmsList("service");
  const items = cms.length ? cms.map((e, idx) => {
    const d = e.data ?? {};
    const features = asStringArray(d.features).length ? asStringArray(d.features) : asText(d.featuresText).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    return { slug: e.slug, title: asText(e.title, `Service ${idx+1}`), image: asText(d.image, "/images/solar-panels.jpg"), summary: asText(d.summary), details: asText(d.description, asText(d.summary)), features };
  }) : SERVICES.map(s => ({ slug:s.slug, title:s.title, image:s.image, summary:s.summary, details:s.details, features:s.features }));

  return (
    <>
      <PageHero eyebrow="Our solutions" title="Solutions Designed for Connected Agricultural Infrastructure" description="From solar-powered cold storage to water-pumping infrastructure, SunPhora brings important agricultural management activities into one digital environment." image="/images/hero-solar-farm.jpg"
        actions={<Link href="/contact"><Button>Contact Us</Button></Link>} />
      <Section eyebrow="What we offer" title="Practical Solutions for Agricultural Operations" description="Each solution is designed to support the people and processes behind solar-powered agricultural infrastructure.">
        <div className="space-y-8">
          {items.map((s, idx) => (
            <div key={s.slug} id={s.slug} className={`grid gap-6 rounded-2xl border border-ink-200 bg-white p-4 shadow-card lg:grid-cols-2 lg:items-center ${idx%2===1?"lg:[&>*:first-child]:order-2":""}`}>
              <img src={s.image} alt={s.title} className="h-72 w-full rounded-xl object-cover" />
              <div className="p-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Solution {idx+1}</p>
                <h3 className="mt-2 text-2xl font-semibold text-ink-900">{s.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{s.details}</p>
                {s.features.length ? <ul className="mt-4 space-y-2">{s.features.map((f) => <li key={f} className="flex gap-2 text-sm text-slate-600"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />{f}</li>)}</ul> : null}
                <div className="mt-5"><Link href="/contact"><Button variant="secondary">Learn More / Contact Us</Button></Link></div>
              </div>
            </div>
          ))}
        </div>
      </Section>
      <Section eyebrow="Get started" title="Looking for a Connected Agricultural Infrastructure Solution?" description="Contact the SunPhora team to learn more about the platform and its available capabilities." tone="brand">
        <Link href="/contact"><Button size="lg">Contact Us</Button></Link>
      </Section>
    </>
  );
}
