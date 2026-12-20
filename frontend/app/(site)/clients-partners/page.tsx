import Link from "next/link";
import { PageHero, Section } from "@/components/site/site-shell";
import { Button } from "@/components/ui/button";
import { getCmsList, asText } from "@/lib/cms";

export const revalidate = 60;

export default async function PartnersPage() {
  const cms = await getCmsList("partner");
  return (
    <>
      <PageHero eyebrow="Clients & partners" title="Working Together for Smarter Agricultural Infrastructure" description="We believe meaningful progress in agricultural technology happens through collaboration. This page highlights the organizations and communities we work with, and those we aim to support as SunPhora grows." image="/images/hero-solar-farm.jpg"
        actions={<Link href="/contact"><Button>Partner With Us</Button></Link>} />
      <Section eyebrow="Our approach" title="Collaboration That Supports Real-World Impact" description="SunPhora is built to support farmers, agricultural operators, institutions, and implementation partners through practical solar-powered infrastructure solutions. We value partnerships that help improve reliability, visibility, and long-term value in agricultural operations." />
      <Section eyebrow="Who we work with" title="Built for the Agricultural Ecosystem" tone="muted">
        <div className="grid gap-4 md:grid-cols-3">
          {["Farmers and Agricultural Operators","Implementation and Service Partners","Institutions and Community Programs"].map((x) => (
            <div key={x} className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card"><h3 className="text-base font-semibold text-ink-900">{x}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">We welcome collaboration with organizations working to strengthen solar-powered agricultural infrastructure and services.</p></div>
          ))}
        </div>
      </Section>
      <Section eyebrow="Partnerships" title={cms.length ? "Our Partners" : "Partnership Opportunities"} description={cms.length ? "Organizations and collaborators connected with SunPhora." : "We are open to working with organizations involved in agriculture, clean energy, rural infrastructure, technology, and service delivery."}>
        {cms.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cms.map((p) => { const d=p.data??{}; const logo=asText(d.logo); const website=asText(d.website); return (
              <div key={p.slug} className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
                {logo ? <img src={logo} alt={asText(p.title,"Partner")} className="h-12 w-auto object-contain" /> : <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-sm font-semibold text-brand-700">{asText(p.title,"P").slice(0,1)}</div>}
                <h3 className="mt-4 text-base font-semibold text-ink-900">{asText(p.title, "Partner")}</h3>
                <p className="mt-1 text-xs font-medium uppercase tracking-wide text-brand-700">{asText(d.category, "Partner")}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{asText(d.description)}</p>
                {website ? <a href={website} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-medium text-brand-700 hover:text-brand-800">Visit website</a> : null}
              </div>
            );})}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-ink-300 bg-canvas p-8 text-center">
            <p className="text-base font-medium text-ink-900">Partner listings will be published here as collaborations are confirmed.</p>
            <p className="mt-2 text-sm text-slate-600">SunPhora does not display unverified logos or claims. If you would like to collaborate, contact our team.</p>
            <div className="mt-5"><Link href="/contact"><Button>Contact Us</Button></Link></div>
          </div>
        )}
      </Section>
    </>
  );
}
