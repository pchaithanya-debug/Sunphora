import { PageHero, Section } from "@/components/site/site-shell";

export default function AboutPage() {
  return (
    <>
      <PageHero eyebrow="About us" title="Building Smarter Agricultural Infrastructure with Solar Energy and Technology" description="SunPhora develops connected solutions for solar-powered agricultural infrastructure, helping people manage operations more efficiently, reliably, and sustainably." image="/images/agri-field.jpg" />
      <Section eyebrow="Who we are" title="Who We Are" description="SunPhora is an agricultural infrastructure management platform focused on solar-powered solutions such as cold storage systems and water pumps. Our goal is to make it easier for farmers, operators, and service teams to manage infrastructure, monitor activity, coordinate maintenance, and support related financial workflows through one connected digital system." />
      <Section eyebrow="Vision & mission" title="Purpose That Guides Our Work" tone="muted">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
            <h3 className="text-lg font-semibold text-ink-900">Our Vision</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">To make solar-powered agricultural infrastructure smarter, more reliable, and easier to manage.</p>
          </div>
          <div className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
            <h3 className="text-lg font-semibold text-ink-900">Our Mission</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">To build practical digital solutions that support efficient operations, better visibility, and sustainable agricultural growth.</p>
          </div>
        </div>
      </Section>
      <Section eyebrow="What we do" title="What We Do" description="We create technology that brings solar-powered agricultural systems into a connected digital environment. Our solutions help manage important activities such as:">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {["Monitoring system activity and performance","Managing service and maintenance workflows","Supporting installation and operational visibility","Organizing user and infrastructure information","Improving day-to-day operational control"].map((item) => (
            <li key={item} className="rounded-xl border border-ink-200 bg-canvas px-4 py-3 text-sm text-slate-700">{item}</li>
          ))}
        </ul>
      </Section>
      <Section eyebrow="Why we exist" title="Why We Exist" description="Agricultural infrastructure is essential, but managing it can be complex. SunPhora exists to simplify that complexity by bringing useful information, connected systems, and practical digital tools into one place." tone="muted">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
          <img src="/images/irrigation.jpg" alt="Solar-powered agricultural irrigation" className="h-80 w-full rounded-2xl object-cover shadow-card" />
          <div className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
            <h3 className="text-lg font-semibold text-ink-900">Built for real conditions</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">From cold storage to water pumping, agricultural infrastructure needs clear visibility and timely service. SunPhora brings the key information and workflows into one place so teams can act with confidence.</p>
            <img src="/images/solar-panels.jpg" alt="Solar panels supporting agricultural infrastructure" className="mt-5 h-40 w-full rounded-xl object-cover" />
          </div>
        </div>
      </Section>
      <Section eyebrow="Our values" title="The Values Behind SunPhora">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[{t:"Practical Innovation",d:"We build solutions that solve real problems."},{t:"Reliability",d:"We value systems people can depend on."},{t:"Sustainability",d:"We support cleaner and more responsible infrastructure."},{t:"Simplicity",d:"We make technology easier to use and understand."},{t:"Trust",d:"We believe strong systems are built on transparency and accountability."}].map((v)=> (
            <div key={v.t} className="rounded-2xl border border-ink-200 bg-white p-5 shadow-card"><h3 className="text-sm font-semibold text-ink-900">{v.t}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">{v.d}</p></div>
          ))}
        </div>
      </Section>
      <Section eyebrow="Our impact" title="Focused on Real-World Value" description="SunPhora supports better use of solar-powered agricultural infrastructure by improving visibility, coordination, and operational control. Our goal is to help agricultural communities benefit from cleaner energy and more connected systems." tone="brand" />
    </>
  );
}
