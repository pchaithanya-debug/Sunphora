import { PageHero, Section } from "@/components/site/site-shell";

export default function TermsPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Terms of Service" description="These terms govern access to and use of the SunPhora website and platform. By using our services, you agree to use them responsibly and in accordance with these terms." image="/images/hero-solar-farm.jpg" />
      <Section eyebrow="Terms" title="Using SunPhora Responsibly">
        <div className="space-y-4 text-sm leading-relaxed text-slate-700">
          <p><span className="font-semibold text-ink-900">Use of services.</span> You may use the website and platform for lawful purposes and in accordance with applicable policies. You must not misuse, disrupt, or attempt unauthorized access to the service.</p>
          <p><span className="font-semibold text-ink-900">Accounts.</span> You are responsible for maintaining the confidentiality of your account credentials and for activity under your account. Notify SunPhora if you suspect unauthorized access.</p>
          <p><span className="font-semibold text-ink-900">Content and information.</span> Website content is provided for general information about SunPhora’s offerings. Features and availability may change as the platform evolves.</p>
          <p><span className="font-semibold text-ink-900">Submissions.</span> When you submit enquiries or applications, you confirm the information you provide is accurate to the best of your knowledge and that you have the right to share it.</p>
          <p><span className="font-semibold text-ink-900">Availability.</span> We aim to keep services available and reliable, but do not guarantee uninterrupted operation. Maintenance, updates, or external factors may affect availability.</p>
          <p><span className="font-semibold text-ink-900">Changes.</span> We may update these terms from time to time. Continued use of the service after updates means you accept the revised terms.</p>
        </div>
      </Section>
    </>
  );
}
