import Link from "next/link";
import { PageHero, Section } from "@/components/site/site-shell";
import { BLOG_POSTS } from "@/lib/site-content";
import { getCmsList, asText } from "@/lib/cms";

export const revalidate = 60;

const categories = ["All","Solar Energy","Smart Agriculture","Cold Storage","Solar Water Pumps","Agricultural Technology","Maintenance and Operations","Company Updates"];

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const sp = await searchParams;
  const category = sp.category || "All";
  const q = (sp.q || "").toLowerCase().trim();
  const cms = await getCmsList("blog");
  const posts = (cms.length ? cms.map((e) => {
    const d = e.data ?? {};
    return { slug: e.slug, title: asText(e.title, "Untitled"), excerpt: asText(d.excerpt), category: asText(d.category, "Company Updates"), image: asText(d.image, "/images/agri-field.jpg"), date: asText(d.publishedAt, asText(d.date, "")), author: asText(d.author, "SunPhora Team") };
  }) : BLOG_POSTS.map(p => ({ slug:p.slug, title:p.title, excerpt:p.excerpt, category:p.category, image:p.image, date:p.date, author:p.author })))
    .filter((p) => (category === "All" || p.category === category) && (!q || p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q)));

  const cats = ["All", ...Array.from(new Set((cms.length ? posts.concat([]) : BLOG_POSTS).map(p=>p.category).concat(categories.slice(1))))];
  return (
    <>
      <PageHero eyebrow="Blog & insights" title="Insights for a Smarter Agricultural Future" description="Explore articles, ideas, and information about solar-powered agricultural infrastructure, clean energy, digital technology, and connected agricultural operations." image="/images/agri-field.jpg" />
      <Section eyebrow="Articles" title="Latest Insights" description="Educational articles and platform-related updates from the SunPhora team.">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {cats.filter((c,i,a)=>a.indexOf(c)===i).map((c) => (
              <Link key={c} href={c==="All"?"/blog":`/blog?category=${encodeURIComponent(c)}`} className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 ${category===c?"bg-brand-600 text-white ring-brand-600":"bg-white text-slate-600 ring-ink-200 hover:text-brand-700"}`}>{c}</Link>
            ))}
          </div>
          <form className="flex gap-2">
            <input name="q" defaultValue={sp.q||""} placeholder="Search articles" className="h-10 rounded-lg border border-ink-200 px-3 text-sm outline-none focus:border-brand-500" />
            <button className="h-10 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">Search</button>
          </form>
        </div>
        {posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink-300 bg-canvas p-8 text-center text-sm text-slate-600">No articles found for this filter.</div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {posts.map((post) => (
              <article key={post.slug} className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-card">
                <img src={post.image} alt={post.title} className="h-48 w-full object-cover" />
                <div className="p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-500"><span className="font-medium text-brand-700">{post.category}</span>{post.date ? <><span>•</span><span>{new Date(post.date).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" })}</span></> : null}</div>
                  <h3 className="mt-2 text-lg font-semibold text-ink-900">{post.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{post.excerpt}</p>
                  <Link href={`/blog/${post.slug}`} className="mt-4 inline-flex text-sm font-medium text-brand-700 hover:text-brand-800">Read article →</Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
