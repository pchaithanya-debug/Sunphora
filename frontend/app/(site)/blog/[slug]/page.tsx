import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/site/site-shell";
import { BLOG_POSTS } from "@/lib/site-content";
import { getCmsBySlug, getCmsList, asText } from "@/lib/cms";

export const revalidate = 60;

export default async function BlogDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cms = await getCmsBySlug("blog", slug);
  const fallback = BLOG_POSTS.find((p) => p.slug === slug);
  if (!cms && !fallback) notFound();
  const d = cms?.data ?? {};
  const post = {
    title: asText(cms?.title, fallback?.title || "Article"),
    excerpt: asText(d.excerpt, fallback?.excerpt || ""),
    category: asText(d.category, fallback?.category || "Company Updates"),
    image: asText(d.image, fallback?.image || "/images/agri-field.jpg"),
    date: asText(d.publishedAt, asText(d.date, fallback?.date || "")),
    author: asText(d.author, fallback?.author || "SunPhora Team"),
    body: Array.isArray(d.body) ? (d.body as unknown[]).filter((x):x is string=>typeof x==="string") : (typeof d.body === "string" && d.body.trim() ? d.body.split(/\n\n+/).map(s=>s.trim()).filter(Boolean) : (fallback?.body || [])),
  };
  const allCms = await getCmsList("blog");
  const related = (allCms.length ? allCms : BLOG_POSTS.map(p=>({slug:p.slug,title:p.title,data:{category:p.category,image:p.image}} as any)))
    .filter((p:any) => p.slug !== slug && asText(p?.data?.category, (p as any).category) === post.category)
    .slice(0,2)
    .map((p:any)=>({ slug:p.slug, title:asText(p.title,(p as any).title), category:asText(p?.data?.category,(p as any).category), image:asText(p?.data?.image, asText((p as any).image, "/images/agri-field.jpg")) }));
  return (
    <>
      <PageHero eyebrow={post.category} title={post.title} description={post.excerpt} image={post.image} />
      <Section eyebrow="Article" title={post.title} description={`By ${post.author}${post.date ? ` • ${new Date(post.date).toLocaleDateString("en-IN", { day:"2-digit", month:"long", year:"numeric" })}` : ""}`}>
        <div className="mx-auto max-w-3xl space-y-5">
          {post.body.map((para, i) => <p key={i} className="text-base leading-relaxed text-slate-700">{para}</p>)}
          <div className="pt-4"><Link href="/blog" className="text-sm font-medium text-brand-700 hover:text-brand-800">← Back to Blog</Link></div>
        </div>
      </Section>
      {related.length > 0 ? (
        <Section eyebrow="Related" title="Related Articles" tone="muted">
          <div className="grid gap-6 md:grid-cols-2">
            {related.map((r) => (
              <Link key={r.slug} href={`/blog/${r.slug}`} className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-card">
                <img src={r.image} alt={r.title} className="h-44 w-full object-cover" />
                <div className="p-5"><p className="text-xs font-medium text-brand-700">{r.category}</p><h3 className="mt-2 text-lg font-semibold text-ink-900">{r.title}</h3></div>
              </Link>
            ))}
          </div>
        </Section>
      ) : null}
    </>
  );
}
