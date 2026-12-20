import Link from "next/link";
import { Leaf, ArrowRight, Sun, Droplets, Warehouse, Wrench, ShieldCheck, BarChart3, Users, Handshake, MessageSquareQuote, HelpCircle, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteShell, Section } from "@/components/site/site-shell";
import { COMPANY, SERVICES, BLOG_POSTS, FAQS } from "@/lib/site-content";
import { getCmsBySlug, getCmsList, asText } from "@/lib/cms";
import { NAV } from "@/lib/site-content";

export const revalidate = 60;

const featureCards = [
  { icon: Sun, title: "Solar-Powered Infrastructure", text: "Use clean energy to support agricultural operations and reduce dependence on conventional power." },
  { icon: BarChart3, title: "Smart Monitoring", text: "Track important system activity and performance with connected digital tools." },
  { icon: Wrench, title: "Maintenance Support", text: "Identify issues early and manage service workflows to keep systems running." },
  { icon: ShieldCheck, title: "Connected Management", text: "Bring infrastructure, users, and operations into one organized platform." },
];

const why = [
  "Designed for solar-powered agricultural infrastructure",
  "Supports both cold storage and water pumping systems",
  "Connects operations, monitoring, and service in one platform",
  "Built for clarity, reliability, and practical use",
  "Focused on real agricultural needs and long-term value",
];

export default async function Home() {
  const [home, cmsServices, cmsPosts, cmsFaqs, navCms, footerCms] = await Promise.all([
    getCmsBySlug("page", "home"),
    getCmsList("service"),
    getCmsList("blog"),
    getCmsList("faq"),
    getCmsList("nav"),
    getCmsList("footer"),
  ]);
  const hd = home?.data ?? {};
  const heroTitle = asText(hd.heroTitle, COMPANY.tagline);
  const heroDesc = asText(hd.heroDescription, COMPANY.description);
  const heroImage = asText(hd.heroImage, "/images/hero-solar-farm.jpg");
  const aboutDesc = asText(hd.aboutDescription, "SunPhora connects solar-powered agricultural infrastructure, monitoring, maintenance coordination, and related financial workflows into one practical digital platform.");
  const impactDesc = asText(hd.impactDescription, "SunPhora supports better use of solar-powered agricultural infrastructure by improving visibility, coordination, and operational control. Our goal is to help agricultural communities benefit from cleaner energy and more connected systems.");
  const services = (cmsServices.length ? cmsServices.slice(0,4).map((e)=>{ const d=e.data??{}; return { slug:e.slug, title:asText(e.title,e.slug), summary:asText(d.summary, asText(d.description)), image:asText(d.image,"/images/solar-panels.jpg"), features: Array.isArray(d.features)?(d.features as unknown[]).filter((x):x is string=>typeof x==="string") : asText(d.featuresText).split(/\r?\n/).map(x=>x.trim()).filter(Boolean) }; }) : SERVICES).slice(0,4);
  const posts = (cmsPosts.length ? cmsPosts.slice(0,3).map((e)=>{ const d=e.data??{}; return { slug:e.slug, title:asText(e.title,"Article"), excerpt:asText(d.excerpt), category:asText(d.category,"Company Updates"), image:asText(d.image,"/images/agri-field.jpg") }; }) : BLOG_POSTS.slice(0,3));
  const faqs = (cmsFaqs.length ? cmsFaqs.slice(0,4).map((e)=>{ const d=e.data??{}; return { q:asText(e.title, asText(d.question,"Question")), a:asText(d.answer, asText(d.body)) }; }) : FAQS.slice(0,4));
  const nav = navCms.length ? navCms.map((e)=>({ label: asText(e.title, asText(e.data?.label, e.slug)), href: asText(e.data?.href, "/") })).filter((x)=>x.label&&x.href) : NAV;
  let footerSections = undefined as undefined | {title:string;links:{label:string;href:string}[]}[];
  if (footerCms.length) {
    const grouped = new Map<string, {label:string;href:string}[]>();
    for (const e of footerCms) { const section = asText(e.data?.section, "Links"); const arr = grouped.get(section) ?? []; arr.push({ label: asText(e.title, asText(e.data?.label, e.slug)), href: asText(e.data?.href, "/") }); grouped.set(section, arr); }
    footerSections = Array.from(grouped.entries()).map(([title,links])=>({title,links}));
  }
  return (
    <SiteShell nav={nav} footerSections={footerSections}>
      <section className="relative overflow-hidden border-b border-ink-200 bg-ink-950 text-white">
        <img src={heroImage} alt="Solar panels over agricultural fields" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950/90 via-brand-950/75 to-ink-900/30" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-28">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-emerald-100"><Leaf className="h-3.5 w-3.5" /> Solar agricultural infrastructure</p>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">{heroTitle}</h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-emerald-50/90 sm:text-lg">{heroDesc}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register"><Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>Register / Get Started</Button></Link>
              <Link href="/services"><Button size="lg" variant="secondary" className="border-white/20 bg-white/10 text-white hover:bg-white/20">Explore Our Solutions</Button></Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur">
              <Warehouse className="h-6 w-6 text-emerald-300" />
              <p className="mt-3 text-sm font-semibold">Cold Storage</p>
              <p className="mt-1 text-sm text-emerald-50/80">Solar-powered storage operations with connected monitoring and service workflows.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur">
              <Droplets className="h-6 w-6 text-sky-300" />
              <p className="mt-3 text-sm font-semibold">Water Pumps</p>
              <p className="mt-1 text-sm text-emerald-50/80">Manage pump infrastructure and support reliable water access for agriculture.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur sm:col-span-2">
              <Users className="h-6 w-6 text-amber-300" />
              <p className="mt-3 text-sm font-semibold">One connected platform</p>
              <p className="mt-1 text-sm text-emerald-50/80">Built for farmers, field teams, administrators, and partners working together.</p>
            </div>
          </div>
        </div>
      </section>

      <Section eyebrow="About SunPhora" title="Built to Support Smarter Agriculture" description={aboutDesc}>
        <Link href="/about" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">Learn more about us <ArrowRight className="h-4 w-4" /></Link>
      </Section>

      <Section eyebrow="Our solutions" title="Solutions for Agricultural Operations" description="SunPhora offers connected solutions that help manage solar-powered agricultural infrastructure more effectively." tone="muted">
        <div className="grid gap-6 lg:grid-cols-2">
          {services.map((s) => (
            <div key={s.slug} className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-card">
              <img src={s.image} alt={s.title} className="h-56 w-full object-cover" />
              <div className="p-6">
                <h3 className="text-xl font-semibold text-ink-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.summary}</p>
                <ul className="mt-4 space-y-2">
                  {s.features.slice(0,4).map((f) => <li key={f} className="flex gap-2 text-sm text-slate-600"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />{f}</li>)}
                </ul>
                <Link href={`/services#${s.slug}`} className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">Learn more <ArrowRight className="h-4 w-4" /></Link>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section eyebrow="Key features" title="Practical Capabilities for Real Operations" description="A connected system designed for clarity, reliability, and day-to-day agricultural use.">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featureCards.map((f) => { const Icon = f.icon; return (
            <div key={f.title} className="rounded-2xl border border-ink-200 bg-canvas p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><Icon className="h-5 w-5" /></div>
              <h3 className="mt-4 text-base font-semibold text-ink-900">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.text}</p>
            </div>
          );})}
        </div>
      </Section>

      <Section eyebrow="How it works" title="A Simple, Connected Flow" description="From installation to monitoring and support, SunPhora helps keep agricultural infrastructure manageable." tone="muted">
        <div className="grid gap-4 md:grid-cols-4">
          {["Set up solar-powered agricultural infrastructure.","Monitor operations through connected digital tools.","Manage maintenance, usage, and service workflows.","Improve reliability and decision-making over time."].map((step, i) => (
            <div key={step} className="rounded-2xl border border-ink-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Step {i+1}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{step}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section eyebrow="Why SunPhora" title="Built for Practical, Long-Term Value" description="We focus on solutions that are useful in real conditions and meaningful for the people who depend on them.">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
          <img src="/images/sustainability.jpg" alt="Sustainable agriculture landscape" className="h-80 w-full rounded-2xl object-cover shadow-card" />
          <ul className="space-y-3">
            {why.map((item) => <li key={item} className="flex gap-3 rounded-xl border border-ink-200 bg-canvas px-4 py-3 text-sm text-slate-700"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-600" />{item}</li>)}
          </ul>
        </div>
      </Section>

      <Section eyebrow="Blog & insights" title="Insights for a Smarter Agricultural Future" description="Practical articles on solar energy, cold storage, water pumps, maintenance, and connected agricultural operations." tone="muted">
        <div className="grid gap-6 md:grid-cols-3">
          {posts.map((post) => (
            <Link key={post.slug} href={`/blog/${post.slug}`} className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-soft">
              <img src={post.image} alt={post.title} className="h-44 w-full object-cover" />
              <div className="p-5">
                <p className="text-xs font-medium text-brand-700">{post.category}</p>
                <h3 className="mt-2 text-lg font-semibold text-ink-900">{post.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{post.excerpt}</p>
              </div>
            </Link>
          ))}
        </div>
        <div className="mt-6"><Link href="/blog" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">View all articles <ArrowRight className="h-4 w-4" /></Link></div>
      </Section>

      <Section eyebrow="Resources" title="More From SunPhora" description="Explore partnerships, real customer stories, answers to common questions, and platform access.">
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <Link href="/clients-partners" className="rounded-2xl border border-ink-200 bg-canvas p-6 transition hover:border-brand-300 hover:bg-white"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><Handshake className="h-5 w-5" /></div><h3 className="mt-4 text-base font-semibold text-ink-900">Clients &amp; Partners</h3><p className="mt-2 text-sm text-slate-600">See how SunPhora works with organizations and communities.</p></Link>
          <Link href="/testimonials" className="rounded-2xl border border-ink-200 bg-canvas p-6 transition hover:border-brand-300 hover:bg-white"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><MessageSquareQuote className="h-5 w-5" /></div><h3 className="mt-4 text-base font-semibold text-ink-900">Testimonials</h3><p className="mt-2 text-sm text-slate-600">Read genuine feedback shared by customers and collaborators.</p></Link>
          <Link href="/faqs" className="rounded-2xl border border-ink-200 bg-canvas p-6 transition hover:border-brand-300 hover:bg-white"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><HelpCircle className="h-5 w-5" /></div><h3 className="mt-4 text-base font-semibold text-ink-900">FAQs</h3><p className="mt-2 text-sm text-slate-600">Find quick answers about SunPhora, services, and support.</p></Link>
          <Link href="/login" className="rounded-2xl border border-ink-200 bg-canvas p-6 transition hover:border-brand-300 hover:bg-white"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><FileText className="h-5 w-5" /></div><h3 className="mt-4 text-base font-semibold text-ink-900">Platform Login</h3><p className="mt-2 text-sm text-slate-600">Already have an account? Sign in to access your dashboard.</p></Link>
        </div>
      </Section>

      <Section eyebrow="FAQs" title="Common Questions" description="A few quick answers before you get started." tone="muted">
        <div className="grid gap-4 lg:grid-cols-2">
          {faqs.map((item) => (
            <details key={item.q} className="rounded-2xl border border-ink-200 bg-white p-5 shadow-card">
              <summary className="cursor-pointer list-none text-sm font-semibold text-ink-900">{item.q}</summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-6"><Link href="/faqs" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">See all FAQs <ArrowRight className="h-4 w-4" /></Link></div>
      </Section>

      <Section eyebrow="Sustainability & impact" title="Supporting Sustainable Growth Through Smart Infrastructure" description={impactDesc} tone="brand">
        <div className="flex flex-wrap gap-3">
          <Link href="/register"><Button size="lg" className="bg-white text-brand-800 hover:bg-emerald-50">Register / Get Started</Button></Link>
          <Link href="/contact"><Button size="lg" variant="secondary" className="border-white/25 bg-transparent text-white hover:bg-white/10">Contact Us</Button></Link>
        </div>
      </Section>

      <Section eyebrow="Contact" title="Let's Build Smarter Agricultural Systems Together" description="If you are interested in solar-powered cold storage, water-pump infrastructure, or connected agricultural management, we would be glad to connect." tone="muted">
        <div className="flex flex-wrap gap-3">
          <Link href="/register"><Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>Register / Get Started</Button></Link>
          <Link href="/contact"><Button size="lg" variant="secondary">Send an Enquiry</Button></Link>
        </div>
      </Section>
    </SiteShell>
  );
}
