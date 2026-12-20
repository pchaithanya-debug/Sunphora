"use client";
import { useEffect, useState } from "react";
import { PageHero, Section } from "@/components/site/site-shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { toast } from "sonner";

type Job = { id?:string; _id?:string; slug:string; title?:string; data?: Record<string, unknown> };
const areas = ["Software Development","Artificial Intelligence and Data","Solar and Renewable Energy","Agricultural Technology","Technical Operations","Business and Partnerships"];

export default function CareersPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [form, setForm] = useState({ fullName:"", email:"", phone:"", position:"General Application", education:"", experienceLevel:"", coverLetter:"", consent:false });
  const [loading, setLoading] = useState(false);
  const [ref, setRef] = useState<string | null>(null);
  const set = (k: keyof typeof form, v: string | boolean) => setForm((s) => ({ ...s, [k]: v }));

  useEffect(() => { fetch((process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/,"") || "") + "/api/v1/website/public/job").then(r=>r.json()).then(j=>setJobs(Array.isArray(j?.data)?j.data:[])).catch(()=>{}); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.consent) { toast.error("Please provide consent to process your application."); return; }
    setLoading(true);
    try {
      const res = await api.post<{reference:string}>("/website/careers/apply", { ...form });
      setRef(res.reference);
      toast.success("Application submitted.");
      setForm({ fullName:"", email:"", phone:"", position:"General Application", education:"", experienceLevel:"", coverLetter:"", consent:false });
    } catch (err: unknown) { const msg = err instanceof Error ? err.message : "Unable to submit application."; toast.error(msg); }
    finally { setLoading(false); }
  }

  return (
    <>
      <PageHero eyebrow="Careers" title="Build Your Future with SunPhora" description="We believe meaningful innovation comes from people who are curious, committed, and interested in solving practical challenges. If you are passionate about technology, clean energy, agriculture, or digital solutions, explore opportunities to grow with SunPhora." image="/images/team.jpg" />
      <Section eyebrow="Why work with us" title="Work on Ideas That Connect Technology and Agriculture" description="SunPhora brings together areas such as software development, agricultural technology, clean energy, infrastructure management, and digital financial workflows. We value continuous learning, collaboration, problem-solving, and a practical approach to innovation.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {areas.map((a) => <div key={a} className="rounded-2xl border border-ink-200 bg-canvas p-5"><h3 className="text-base font-semibold text-ink-900">{a}</h3><p className="mt-2 text-sm text-slate-600">Opportunities in this area will be announced here when available.</p></div>)}
        </div>
      </Section>
      <Section eyebrow="Current openings" title="Current Openings" description="Published job openings appear below." tone="muted">
        {jobs.length ? (
          <div className="grid gap-4">
            {jobs.map((j)=>{ const d=j.data??{}; return (
              <div key={j.slug} className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h3 className="text-lg font-semibold text-ink-900">{j.title || "Opening"}</h3><p className="mt-1 text-sm text-slate-500">{String(d.department||"General")} • {String(d.type||"Role")} • {String(d.location||"Location to be confirmed")}</p></div>
                  <Button variant="secondary" onClick={()=>{ set("position", String(j.title||"General Application")); document.getElementById("apply-form")?.scrollIntoView({behavior:"smooth"}); }}>Apply Now</Button>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{String(d.description||"")}</p>
                {d.responsibilities ? <p className="mt-3 text-sm text-slate-600"><span className="font-medium text-ink-800">Responsibilities:</span> {String(d.responsibilities)}</p> : null}
                {d.requirements ? <p className="mt-2 text-sm text-slate-600"><span className="font-medium text-ink-800">Requirements:</span> {String(d.requirements)}</p> : null}
              </div>
            );})}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-ink-300 bg-white p-8 text-center">
            <p className="text-base font-medium text-ink-900">No Current Openings</p>
            <p className="mt-2 text-sm text-slate-600">Thank you for your interest in SunPhora. There are currently no published vacancies. Please check this page again for future opportunities.</p>
          </div>
        )}
        <div className="mt-8 rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
          <h3 className="text-lg font-semibold text-ink-900">Internships</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">We welcome opportunities to connect with students and aspiring professionals interested in technology, renewable energy, and agricultural innovation. Internship opportunities will be announced here when available.</p>
        </div>
      </Section>
      <Section eyebrow="Apply" title="Submit an Application" description="Share your details for an opening or a general application. Your application is stored securely and made available to authorized administrators.">
        <div className="grid gap-8 lg:grid-cols-2">
          <form id="apply-form" onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Full Name *</span><input required value={form.fullName} onChange={e=>set("fullName",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
              <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Email Address *</span><input required type="email" value={form.email} onChange={e=>set("email",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
              <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Mobile Number *</span><input required value={form.phone} onChange={e=>set("phone",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
              <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Position Applied For *</span><input required value={form.position} onChange={e=>set("position",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
              <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Education</span><input value={form.education} onChange={e=>set("education",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" /></label>
              <label className="text-sm"><span className="mb-1 block font-medium text-ink-800">Experience Level</span><input value={form.experienceLevel} onChange={e=>set("experienceLevel",e.target.value)} className="h-10 w-full rounded-lg border border-ink-200 px-3" placeholder="e.g. Fresher, 2-5 years" /></label>
            </div>
            <label className="block text-sm"><span className="mb-1 block font-medium text-ink-800">Cover Letter / Message</span><textarea value={form.coverLetter} onChange={e=>set("coverLetter",e.target.value)} rows={5} className="w-full rounded-lg border border-ink-200 px-3 py-2" /></label>
            <label className="flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" checked={form.consent} onChange={e=>set("consent",e.target.checked)} className="mt-1" /><span>I consent to SunPhora processing this application data for recruitment-related communication. *</span></label>
            <Button type="submit" isLoading={loading}>Submit Application</Button>
            {ref ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Application received. Reference: <span className="font-semibold">{ref}</span></p> : null}
          </form>
          <div className="rounded-2xl border border-ink-200 bg-canvas p-6">
            <h3 className="text-base font-semibold text-ink-900">What happens next</h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li>• Your application is stored securely and made available to authorized SunPhora administrators.</li>
              <li>• You receive a reference number for your submission.</li>
              <li>• If a suitable opportunity is available, the team may contact you using the details provided.</li>
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">To keep storage and bandwidth low, resume file uploads are disabled on this form. If needed, the SunPhora team can request your resume by email.</p>
          </div>
        </div>
      </Section>
    </>
  );
}
