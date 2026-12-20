import { PageHero, Section } from "@/components/site/site-shell";

export default function TestimonialsPage() {
  return (
    <>
      <PageHero eyebrow="Testimonials" title="Real Experiences. Meaningful Progress." description="We believe the value of technology is best understood through the experiences of the people who use it. This section will feature genuine feedback from customers and collaborators as SunPhora grows." image="/images/sustainability.jpg" />
      <Section eyebrow="Customer stories" title="Customer Stories Are Coming Soon" description="SunPhora will publish only verified, approved feedback from real customers and collaborators.">
        <div className="rounded-2xl border border-dashed border-ink-300 bg-canvas p-10 text-center">
          <p className="text-base font-medium text-ink-900">No testimonials published yet.</p>
          <p className="mt-2 text-sm text-slate-600">We do not publish fabricated reviews or ratings. Genuine experiences will be shared here when available.</p>
        </div>
      </Section>
    </>
  );
}
