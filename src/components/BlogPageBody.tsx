import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BlogLeadCTA } from "@/components/BlogLeadCTA";
import { JsonLd } from "@/components/JsonLd";
import { RelatedTours } from "@/components/RelatedTours";
import { WhatsAppButton, WhatsAppSticky } from "@/components/WhatsAppButton";
import { blogWhatsAppMessage, defaultRelatedTourSlugs } from "@/lib/conversion";
import { getToursBySlugs } from "@/lib/content";
import { localizeGenericHeading } from "@/lib/chrome-i18n";
import { copyFor } from "@/lib/market-copy";
import { blogLanguageAlternates } from "@/lib/hreflang";
import { blogPath, blogsIndexPath, withMarketPrefix, MARKETS, type MarketId } from "@/lib/markets";
import { contentPageTitle, openGraphImage } from "@/lib/metadata";
import { articleSchema, breadcrumbSchema, faqSchema } from "@/lib/schema";
import { siteConfig } from "@/lib/site";
import type { BlogPost } from "@/lib/types";

type Chrome = {
  eyebrow: (date: string) => string;
  relatedHeading: string;
  tocHeading: string;
  faqHeading: string;
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  packagesLabel: string;
};

const CHROME: Record<MarketId, Chrome> = {
  en: {
    eyebrow: (date) => `Peru Travel · Updated ${date}`,
    relatedHeading: "Tours mentioned in this guide",
    tocHeading: "In this guide",
    faqHeading: "Questions travelers ask before they book",
    ctaTitle: "Ready to turn this guide into a real itinerary?",
    ctaBody: "Tell us your dates and group size — we reply on WhatsApp with options and prices.",
    ctaLabel: "Chat with our Cusco team",
    packagesLabel: "View all Peru packages →",
  },
  es: {
    eyebrow: (date) => `Guía de viaje · Actualizado ${date}`,
    relatedHeading: "Tours mencionados en esta guía",
    tocHeading: "En esta guía",
    faqHeading: "Preguntas antes de reservar",
    ctaTitle: "¿Convertimos esta guía en un itinerario real?",
    ctaBody: "Cuéntanos fechas y tamaño del grupo — respondemos por WhatsApp con opciones y precios.",
    ctaLabel: "Hablar con el equipo en Cusco",
    packagesLabel: "Ver todos los paquetes a Perú →",
  },
  pt: {
    eyebrow: (date) => `Guia de viagem · Atualizado ${date}`,
    relatedHeading: "Pacotes mencionados neste guia",
    tocHeading: "Neste guia",
    faqHeading: "Perguntas antes de reservar",
    ctaTitle: "Vamos transformar este guia em um roteiro real?",
    ctaBody: "Envie datas e tamanho do grupo — respondemos no WhatsApp com opções e preços.",
    ctaLabel: "Falar com a equipe em Cusco",
    packagesLabel: "Ver todos os pacotes para o Peru →",
  },
};

export function blogMetadata(blog: BlogPost, market: MarketId): Metadata {
  const path = blogPath(market, blog.slug);
  return {
    title: contentPageTitle(blog.seo.title),
    description: blog.seo.description,
    alternates: { canonical: path, languages: blogLanguageAlternates(blog.slug) },
    openGraph: {
      title: blog.seo.title,
      description: blog.seo.description,
      url: `${siteConfig.baseUrl}${path}`,
      type: "article",
      locale: MARKETS[market].ogLocale,
      publishedTime: blog.publishedAt,
      modifiedTime: blog.modifiedAt,
      images: openGraphImage(blog.heroImage, blog.h1),
    },
  };
}

function sectionHeadingId(heading: string) {
  return heading
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function BlogPageBody({ blog, market }: { blog: BlogPost; market: MarketId }) {
  const copy = copyFor(market);
  const chrome = CHROME[market];
  const path = blogPath(market, blog.slug);
  const url = `${siteConfig.baseUrl}${path}`;
  const tourSlugs =
    blog.relatedTourSlugs.length >= 2
      ? blog.relatedTourSlugs
      : defaultRelatedTourSlugs(blog.slug, market);
  const relatedTours = getToursBySlugs(tourSlugs.slice(0, 4), market);
  const waMessage = blogWhatsAppMessage(blog.h1, market);
  const packagesHref = withMarketPrefix(market, "/packages/");
  const mpHref = withMarketPrefix(market, "/machu-picchu-packages/");

  const faqs = blog.faq ?? [];
  const showToc = blog.sections.length >= 3;

  return (
    <>
      <JsonLd
        data={[
          articleSchema({
            headline: blog.h1,
            description: blog.seo.description,
            url,
            datePublished: blog.publishedAt,
            dateModified: blog.modifiedAt,
            image: blog.heroImage,
          }),
          breadcrumbSchema([
            { name: copy.home, url: `${siteConfig.baseUrl}${withMarketPrefix(market, "/")}` },
            { name: copy.blog, url: `${siteConfig.baseUrl}${blogsIndexPath(market)}` },
            { name: blog.h1, url },
          ]),
          ...(faqs.length > 0 ? [faqSchema(faqs)] : []),
        ]}
      />

      <article className="bg-white">
        {blog.heroImage ? (
          <div className="relative aspect-[16/9] max-h-[480px] w-full bg-stone-100">
            <Image
              src={blog.heroImage}
              alt={blog.heroImageAlt || blog.h1}
              fill
              preload
              fetchPriority="high"
              className="object-cover"
              sizes="100vw"
            />
          </div>
        ) : null}

        <div className="mx-auto max-w-3xl px-4 py-10">
          <p className="text-sm font-medium uppercase tracking-wide text-pgt-gold">
            {chrome.eyebrow(blog.modifiedAt)}
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-stone-900 md:text-4xl">
            {blog.h1}
          </h1>
          {blog.intro ? (
            <p className="mt-6 text-lg leading-relaxed text-stone-600">{blog.intro}</p>
          ) : null}

          {showToc ? (
            <nav
              aria-label={chrome.tocHeading}
              className="mt-8 rounded-xl border border-stone-200 bg-stone-50 px-5 py-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                {chrome.tocHeading}
              </p>
              <ol className="mt-3 space-y-1.5 text-sm">
                {blog.sections.map((section) => {
                  const id = sectionHeadingId(section.heading);
                  return (
                    <li key={id}>
                      <a
                        href={`#${id}`}
                        className="text-pgt-blue underline-offset-2 hover:underline"
                      >
                        {localizeGenericHeading(section.heading, market)}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>
          ) : null}

          <div className="prose-pgt mt-8">
            {blog.bodyHtml ? (
              <div dangerouslySetInnerHTML={{ __html: blog.bodyHtml }} />
            ) : null}
            {blog.sections.map((section, index) => {
              const id = sectionHeadingId(section.heading);
              return (
              <section key={`${id}-${index}`} id={id} className="scroll-mt-24">
                <h2>{localizeGenericHeading(section.heading, market)}</h2>
                {section.body.split(/\n\n+/).map((para) => (
                  <p key={para.slice(0, 80)}>{para}</p>
                ))}
                {index === 0 && (
                  <BlogLeadCTA message={waMessage} slug={blog.slug} pagePath={path} />
                )}
              </section>
              );
            })}
          </div>

          {blog.sections.length === 0 && (
            <BlogLeadCTA message={waMessage} slug={blog.slug} pagePath={path} />
          )}

          {faqs.length > 0 ? (
            <section id="faq" className="mt-12 border-t border-stone-200 pt-10">
              <h2 className="text-2xl font-bold text-stone-900">{chrome.faqHeading}</h2>
              <dl className="mt-6 space-y-4">
                {faqs.map((item) => (
                  <div
                    key={item.q}
                    className="rounded-xl border border-stone-200 bg-stone-50 px-5 py-4"
                  >
                    <dt className="font-semibold text-stone-900">{item.q}</dt>
                    <dd className="mt-2 text-sm leading-relaxed text-stone-600">{item.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          <RelatedTours
            tours={relatedTours}
            pagePath={path}
            heading={chrome.relatedHeading}
            market={market}
          />

          <div className="mt-10 rounded-xl bg-pgt-blue p-6 text-center text-white md:p-8">
            <p className="text-lg font-semibold">{chrome.ctaTitle}</p>
            <p className="mt-2 text-sm text-blue-100">{chrome.ctaBody}</p>
            <WhatsAppButton
              label={chrome.ctaLabel}
              message={waMessage}
              utmContent={`blog_${blog.slug}`}
              contentType="blog"
              contentSlug={blog.slug}
              pagePath={path}
              className="mt-4"
            />
          </div>

          <p className="mt-8 flex flex-wrap gap-4 text-sm">
            <Link href={packagesHref} className="font-medium text-pgt-blue hover:underline">
              {chrome.packagesLabel}
            </Link>
            {market === "en" ? (
              <Link href={mpHref} className="font-medium text-pgt-blue hover:underline">
                Machu Picchu tours →
              </Link>
            ) : null}
          </p>
        </div>
      </article>

      <WhatsAppSticky
        message={waMessage}
        utmContent={`blog_${blog.slug}_sticky`}
        contentType="blog"
        contentSlug={blog.slug}
        pagePath={path}
      />
    </>
  );
}
