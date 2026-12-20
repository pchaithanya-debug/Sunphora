import { PageHero, Section } from "@/components/site/site-shell";

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Privacy Policy" description="SunPhora respects your privacy and is committed to handling personal information responsibly. This page explains how information may be collected, used, and protected when you use our website or platform." image="/images/agri-field.jpg" />
      <Section eyebrow="Policy" title="How We Handle Information">
        <div className="space-y-4 text-sm leading-relaxed text-slate-700">
          <p><span className="font-semibold text-ink-900">Information we may collect.</span> We may collect information you provide directly, such as your name, email address, phone number, organization, enquiry details, application details, and account information. We may also collect technical information needed to operate and secure the service.</p>
          <p><span className="font-semibold text-ink-900">How we use information.</span> We use information to respond to enquiries, process applications, provide and improve services, manage accounts, maintain security, and communicate important service-related updates.</p>
          <p><span className="font-semibold text-ink-900">Sharing.</span> We do not sell personal information. Information may be shared with authorized personnel or service providers only as needed to operate the service, comply with law, or protect the platform and its users.</p>
          <p><span className="font-semibold text-ink-900">Data security.</span> We apply reasonable technical and organizational measures to protect information. No method of transmission or storage is completely secure, and users should also protect their account credentials.</p>
          <p><span className="font-semibold text-ink-900">Your choices.</span> You may request access, correction, or deletion of your personal information where applicable by contacting SunPhora through the Contact page.</p>
          <p><span className="font-semibold text-ink-900">Updates.</span> This policy may be updated from time to time. The latest version will be posted on this page.</p>
        </div>
      </Section>
    </>
  );
}
