import { PageHero, Section } from "@/components/site/site-shell";
import { getCmsBySlug, asText } from "@/lib/cms";

export const revalidate = 60;

const fallbackBody = 'SunPhora respects your privacy and is committed to handling personal information responsibly. This page explains how information may be collected, used, and protected when you use our website or platform.';

export default async function LegalPage() {
  const cms = await getCmsBySlug("legal", "privacy-policy");
  const d = cms?.data ?? {};
  const title = asText(cms?.title, "Privacy Policy");
  const description = asText(d.description, "SunPhora respects your privacy and is committed to handling personal information responsibly. This page explains how information may be collected, used, and protected when you use our website or platform.");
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
