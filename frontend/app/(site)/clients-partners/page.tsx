import Link from "next/link";
import { PageHero, Section } from "@/components/site/site-shell";
import { Button } from "@/components/ui/button";

export default function PartnersPage() {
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
      <Section eyebrow="Partnerships" title="Partnership Opportunities" description="We are open to working with organizations involved in agriculture, clean energy, rural infrastructure, technology, and service delivery.">
        <div className="rounded-2xl border border-dashed border-ink-300 bg-canvas p-8 text-center">
          <p className="text-base font-medium text-ink-900">Partner listings will be published here as collaborations are confirmed.</p>
          <p className="mt-2 text-sm text-slate-600">SunPhora does not display unverified logos or claims. If you would like to collaborate, contact our team.</p>
          <div className="mt-5"><Link href="/contact"><Button>Contact Us</Button></Link></div>
        </div>
      </Section>
    </>
  );
}
