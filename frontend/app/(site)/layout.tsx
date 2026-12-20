import type { ReactNode } from "react";
import { SiteShell, type NavItem, type FooterSection } from "@/components/site/site-shell";
import { getCmsList, asText } from "@/lib/cms";
import { NAV } from "@/lib/site-content";

export const revalidate = 60;

export default async function PublicSiteLayout({ children }: { children: ReactNode }) {
  const [navCms, footerCms] = await Promise.all([getCmsList("nav"), getCmsList("footer")]);
  const nav: NavItem[] = navCms.length
    ? navCms.map((e) => ({ label: asText(e.title, asText(e.data?.label, e.slug)), href: asText(e.data?.href, "/") })).filter((x) => x.label && x.href)
    : NAV;

  let footerSections: FooterSection[] | undefined;
  if (footerCms.length) {
    const grouped = new Map<string, { label: string; href: string }[]>();
    for (const e of footerCms) {
      const section = asText(e.data?.section, "Links");
      const arr = grouped.get(section) ?? [];
      arr.push({ label: asText(e.title, asText(e.data?.label, e.slug)), href: asText(e.data?.href, "/") });
      grouped.set(section, arr);
    }
    footerSections = Array.from(grouped.entries()).map(([title, links]) => ({ title, links }));
  }

  return <SiteShell nav={nav} footerSections={footerSections}>{children}</SiteShell>;
}
