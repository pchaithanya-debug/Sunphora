import { PageHero, Section } from "@/components/site/site-shell";
import { getCmsBySlug, asText } from "@/lib/cms";

export const revalidate = 60;

const fallbackBody = 'These terms govern access to and use of the SunPhora website and platform. By using our services, you agree to use them responsibly and in accordance with these terms.';

export default async function LegalPage() {
  const cms = await getCmsBySlug("legal", "terms-of-service");
  const d = cms?.data ?? {};
  const title = asText(cms?.title, "Terms of Service");
  const description = asText(d.description, "These terms govern access to and use of the SunPhora website and platform. By using our services, you agree to use them responsibly and in accordance with these terms.");
  const body = asText(d.body, fallbackBody);
  const updated = asText(d.lastUpdated, asText(d.effectiveDate));
  return (
    <>
      <PageHero eyebrow="Legal" title={title} description={description} image="/images/agri-field.jpg" />
      <Section eyebrow="Policy" title={title} description={updated ? `Last updated: ${updated}` : undefined}>
        <div className="space-y-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">{body}</div>
      </Section>
    </>
  );
}
