import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/site/site-shell";
import { BLOG_POSTS } from "@/lib/site-content";

export default async function BlogDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) notFound();
  const related = BLOG_POSTS.filter((p) => p.slug !== post.slug && p.category === post.category).slice(0, 2);
  return (
    <>
      <PageHero eyebrow={post.category} title={post.title} description={post.excerpt} image={post.image} />
      <Section eyebrow="Article" title={post.title} description={`By ${post.author} • ${new Date(post.date).toLocaleDateString("en-IN", { day:"2-digit", month:"long", year:"numeric" })}`}>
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
