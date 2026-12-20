import { PageHero, Section } from "@/components/site/site-shell";
import { FAQS } from "@/lib/site-content";
import { getCmsList, asText } from "@/lib/cms";

export const revalidate = 60;

export default async function FaqsPage() {
  const cms = await getCmsList("faq");
  const faqs = cms.length ? cms.map((e) => { const d=e.data??{}; return { q: asText(e.title, asText(d.question, "Question")), a: asText(d.answer, asText(d.body)) }; }) : FAQS.map(f => ({ q:f.q, a:f.a }));
  return (
    <>
      <PageHero eyebrow="FAQs" title="Frequently Asked Questions" description="Find quick answers to common questions about SunPhora, our solutions, and how our platform supports solar-powered agricultural infrastructure." image="/images/agri-field.jpg" />
      <Section eyebrow="General questions" title="Answers About SunPhora">
        <div className="space-y-3">
          {faqs.map((item) => (
            <details key={item.q} className="group rounded-2xl border border-ink-200 bg-white p-5 shadow-card">
              <summary className="cursor-pointer list-none pr-6 text-sm font-semibold text-ink-900 marker:content-none">{item.q}</summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.a}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  );
}
