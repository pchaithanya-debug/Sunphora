"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageHero, Section } from "@/components/site/site-shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { toast } from "sonner";

const types = ["General Enquiry","Solar Cold Storage","Solar Water Pumps","Infrastructure Management","Maintenance Support","Financial Services","Partnership Opportunities","Other"];

function ContactForm() {
  const sp = useSearchParams();
  const initialType = types.includes(sp.get("type") || "") ? (sp.get("type") as string) : "General Enquiry";
  const [form, setForm] = useState({ fullName:"", email:"", phone:"", enquiryType: initialType, subject:"", message:"", consent:false });
  const [loading, setLoading] = useState(false);
  const [ref, setRef] = useState<string | null>(null);
  const set = (k: keyof typeof form, v: string | boolean) => setForm((s) => ({ ...s, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.consent) { toast.error("Please provide consent so we can respond to your enquiry."); return; }
    setLoading(true);
    try {
      const res = await api.post<{reference:string}>("/website/contact", form);
      setRef(res.reference);
      toast.success("Enquiry submitted.");
      setForm({ fullName:"", email:"", phone:"", enquiryType: initialType, subject:"", message:"", consent:false });
    } catch (err: unknown) { const msg = err instanceof Error ? err.message : "Unable to submit enquiry."; toast.error(msg); }
    finally { setLoading(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Full Name *</span><input required value={form.fullName} onChange={e=>set("fullName",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
        <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Email Address *</span><input required type="email" value={form.email} onChange={e=>set("email",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
        <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Phone Number</span><input value={form.phone} onChange={e=>set("phone",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
        <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Enquiry Type *</span><select value={form.enquiryType} onChange={e=>set("enquiryType",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3 bg-white">{types.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
      </div>
      <label className="block text-sm"><span className="mb-1 block font-medium text-ink-800">Subject *</span><input required value={form.subject} onChange={e=>set("subject",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
      <label className="block text-sm"><span className="mb-1 block font-medium text-ink-800">Message *</span><textarea required value={form.message} onChange={e=>set("message",e.target.value)} rows={6} className="w-full rounded-lg border border-ink-200 px-3 py-2" /></label>
      <label className="flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" checked={form.consent} onChange={e=>set("consent",e.target.checked)} className="mt-1" /><span>I consent to SunPhora using this information to respond to my enquiry. *</span></label>
      <Button type="submit" isLoading={loading}>Send Enquiry</Button>
      {ref ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Thank you. Your enquiry was received. Reference: <span className="font-semibold">{ref}</span></p> : null}
    </form>
  );
}

export default function ContactPage() {
  return (
    <>
      <PageHero eyebrow="Contact" title="Let's Start a Conversation" description="Whether you want to learn more about SunPhora, explore our solutions, discuss a partnership, or ask a question, we would be happy to hear from you." image="/images/solar-panels.jpg" />
      <Section eyebrow="Contact us" title="Send Us Your Enquiry" description="Share your requirements with us. Our team will review your message and respond using the contact details you provide.">
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <Suspense fallback={<div className="rounded-2xl border border-ink-200 bg-white p-6">Loading form...</div>}><ContactForm /></Suspense>
          <div className="space-y-4">
            <div className="rounded-2xl border border-ink-200 bg-canvas p-6">
              <h3 className="text-base font-semibold text-ink-900">Contact Information</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">Official contact details will be displayed here when verified. Until then, please use this enquiry form and the SunPhora team will respond through the details you provide.</p>
              <div className="mt-4 space-y-3 text-sm text-slate-600">
                <p><span className="font-medium text-ink-800">Email:</span> Available when verified</p>
                <p><span className="font-medium text-ink-800">Phone:</span> Available when verified</p>
                <p><span className="font-medium text-ink-800">Address:</span> Available when verified</p>
                <p><span className="font-medium text-ink-800">Support hours:</span> Available when verified</p>
              </div>
            </div>
            <div className="rounded-2xl border border-brand-200 bg-brand-50 p-6">
              <h3 className="text-base font-semibold text-ink-900">Need platform access?</h3>
              <p className="mt-2 text-sm text-slate-600">Use the platform login for existing accounts, or register if you are eligible for a supported role.</p>
              <div className="mt-4 flex gap-2"><a href="/login" className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white">Login</a><a href="/register" className="inline-flex h-9 items-center rounded-lg border border-brand-200 bg-white px-4 text-sm font-medium text-brand-700">Register</a></div>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
