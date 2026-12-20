'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Leaf, Menu, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COMPANY, NAV } from "@/lib/site-content";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  return (
    <header className="sticky top-0 z-40 border-b border-ink-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm"><Leaf className="h-5 w-5" /></span>
          <div>
            <p className="text-sm font-semibold leading-none text-ink-900">{COMPANY.name}</p>
            <p className="mt-1 hidden text-[10px] font-medium uppercase tracking-[0.16em] text-brand-700 sm:block">Solar agricultural infrastructure</p>
          </div>
        </Link>
        <nav className="hidden items-center gap-5 lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={cn("text-sm font-medium transition-colors hover:text-brand-700", pathname === item.href ? "text-brand-700" : "text-slate-600")}>{item.label}</Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <Link href={isAuthenticated ? "/dashboard" : "/login"}><Button variant="ghost">{isAuthenticated ? "Dashboard" : "Sign In"}</Button></Link>
          <Link href="/register"><Button rightIcon={<ArrowRight className="h-4 w-4" />}>Register / Get Started</Button></Link>
        </div>
        <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-700 lg:hidden" aria-label={open?"Close menu":"Open menu"} onClick={() => setOpen(v=>!v)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open ? (
        <div className="border-t border-ink-200 bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-1">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={cn("rounded-lg px-3 py-2 text-sm font-medium", pathname===item.href?"bg-brand-50 text-brand-700":"text-slate-700 hover:bg-ink-50")}>{item.label}</Link>
            ))}
          </nav>
          <div className="mt-4 grid gap-2">
            <Link href={isAuthenticated ? "/dashboard" : "/login"} onClick={()=>setOpen(false)}><Button variant="secondary" className="w-full">{isAuthenticated ? "Dashboard" : "Sign In"}</Button></Link>
            <Link href="/register" onClick={()=>setOpen(false)}><Button className="w-full">Register / Get Started</Button></Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white"><Leaf className="h-4.5 w-4.5" /></span>
            <p className="text-sm font-semibold text-ink-900">{COMPANY.name}</p>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">{COMPANY.description}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Company</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-slate-600">
            <Link href="/about" className="hover:text-brand-700">About Us</Link>
            <Link href="/services" className="hover:text-brand-700">Services</Link>
            <Link href="/blog" className="hover:text-brand-700">Blog &amp; Insights</Link>
            <Link href="/careers" className="hover:text-brand-700">Careers</Link>
            <Link href="/contact" className="hover:text-brand-700">Contact Us</Link>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Resources</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-slate-600">
            <Link href="/clients-partners" className="hover:text-brand-700">Clients &amp; Partners</Link>
            <Link href="/testimonials" className="hover:text-brand-700">Testimonials</Link>
            <Link href="/faqs" className="hover:text-brand-700">FAQs</Link>
            <Link href="/login" className="hover:text-brand-700">Platform Login</Link>
            <Link href="/register" className="hover:text-brand-700">Create Account</Link>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Legal &amp; Contact</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-slate-600">
            <Link href="/privacy-policy" className="hover:text-brand-700">Privacy Policy</Link>
            <Link href="/terms-of-service" className="hover:text-brand-700">Terms of Service</Link>
            <Link href="/contact" className="hover:text-brand-700">Send an Enquiry</Link>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">Contact details are published here when verified by the SunPhora team.</p>
        </div>
      </div>
      <div className="border-t border-ink-100">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} {COMPANY.name}. All rights reserved.</span>
          <span>{COMPANY.tagline}</span>
        </div>
      </div>
    </footer>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink-900">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageHero({ eyebrow, title, description, image, actions }: { eyebrow?: string; title: string; description: string; image: string; actions?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-ink-200 bg-ink-900 text-white">
      <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink-950/85 via-brand-950/70 to-ink-900/30" />
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        {eyebrow ? <p className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-emerald-100">{eyebrow}</p> : null}
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-emerald-50/90 sm:text-lg">{description}</p>
        {actions ? <div className="mt-8 flex flex-wrap gap-3">{actions}</div> : null}
      </div>
    </section>
  );
}

export function Section({ eyebrow, title, description, children, className, tone = "white" }: { eyebrow?: string; title: string; description?: string; children?: React.ReactNode; className?: string; tone?: "white" | "muted" | "brand" }) {
  const tones = { white: "bg-white", muted: "bg-canvas", brand: "bg-brand-950 text-white" } as const;
  return (
    <section className={cn("border-b border-ink-200 py-16 sm:py-20", tones[tone], className)}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          {eyebrow ? <p className={cn("text-xs font-semibold uppercase tracking-[0.18em]", tone==="brand"?"text-emerald-300":"text-brand-700")}>{eyebrow}</p> : null}
          <h2 className={cn("mt-3 text-3xl font-semibold tracking-tight sm:text-4xl", tone==="brand"?"text-white":"text-ink-900")}>{title}</h2>
          {description ? <p className={cn("mt-4 text-base leading-relaxed", tone==="brand"?"text-emerald-50/85":"text-slate-600")}>{description}</p> : null}
        </div>
        {children ? <div className="mt-10">{children}</div> : null}
      </div>
    </section>
  );
}
