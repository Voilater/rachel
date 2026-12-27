import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Gem, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { InstagramReelStrip } from "@/components/InstagramReelStrip";
import { ProductCard } from "@/components/ProductCard";
import { PageLayout } from "@/components/layout/PageLayout";
import { emptyShopFilters } from "@/lib/shop-filters";
import { toInventoryItem } from "@/lib/inventory-store";
import {
  DEFAULT_SHOP_CATEGORIES,
  normalizeShopCategory,
} from "@/lib/shop-categories";
import { staticInventoryItems } from "@/lib/static-catalog";
import { getStaticReelViews } from "@/lib/static-reel-views";
import { isStaticSite } from "@/lib/static-site";
import { siteConfig, type Product } from "@/lib/site-data";
import { fetchInstagramReelViews } from "@/server/instagram";
import { listShopProducts } from "@/server/products";
import { aeoAnswers, buildPageHead, faqJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";

const HERO_IMAGE = "/images/hero.png";
const PHILOSOPHY_IMAGE = "/images/hero.png";
const JOURNAL_IMAGE = "/images/hero.png";

const HERO_FEATURED = [
  {
    id: "hero-feature-1",
    name: "Handmade jewelry collection",
    image: "/images/hero-feature-1.png",
    href: "/shop" as const,
  },
  {
    id: "hero-feature-2",
    name: "Custom bracelets and watches",
    image: "/images/hero-feature-2.png",
    href: "/shop" as const,
  },
  {
    id: "hero-feature-3",
    name: "Floral sets and beaded watches",
    image: "/images/hero-feature-3.png",
    href: "/shop" as const,
  },
] as const;

const BEAD_CATEGORIES = new Set(["Beads", "Fancy beads", "Raw materials"]);
const BRAND_PROMISES = [
  "Handcrafted with love",
  "Secure checkout",
  "Shipping across India",
  "Made in Madurai",
  "Custom jewellery available",
];
const CUSTOMER_REVIEW_IMAGES = Array.from(
  { length: 15 },
  (_, index) =>
    `/images/customer-reviews/review-${String(index + 1).padStart(2, "0")}.jpeg`,
);
const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  Bracelets: "/images/magnetic-bracelet.png",
  Chain: "/images/pearl-chain.png",
  Charms: "/images/hero-feature-1.png",
  Miniature: "/images/kids-beads-malai-chain.png",
  Beads: "/images/chip-bead-bracelet.png",
  "Raw materials": "/images/hero-feature-2.png",
  "Fancy beads": "/images/hero-feature-3.png",
  Earrings: "/images/butterfly-invisible-chain-earrings.png",
  "Anti tarnish": "/images/red-ad-stone-invisible-chain.png",
  Custom: "/images/name-bracelet.png",
};

const homeFaqs = [
  {
    question: "What does Rachel Paradise sell?",
    answer: aeoAnswers.whatWeSell,
  },
  {
    question: "Can I customize jewelry at Rachel Paradise?",
    answer: aeoAnswers.customization,
  },
  {
    question: "Does Rachel Paradise ship handmade jewelry?",
    answer: aeoAnswers.shipping,
  },
];

export const Route = createFileRoute("/")({
  head: () =>
    buildPageHead({
      title: `${siteConfig.name} — Where every jewel is handmade with love`,
      description: siteConfig.description,
      path: "/",
      image: HERO_IMAGE,
      keywords: [
        "Rachel Paradise jewelry",
        "handcrafted bracelets",
        "custom bead jewelry",
        "premium jewelry India",
      ],
    }),
  loader: async () => {
    if (isStaticSite) {
      const featured = staticInventoryItems.filter(
        (product) => product.featured,
      );
      const trendingProducts = (
        featured.length ? featured : staticInventoryItems
      ).slice(0, 4);
      return {
        reelViews: getStaticReelViews(),
        trendingProducts,
        recommendedProducts: staticInventoryItems
          .filter(
            (product) =>
              !trendingProducts.some((trending) => trending.id === product.id),
          )
          .slice(0, 4),
        beadProducts: staticInventoryItems
          .filter((product) => BEAD_CATEGORIES.has(product.category))
          .slice(0, 4),
        productError: null,
      };
    }

    try {
      const [featuredResult, beadResult] = await Promise.all([
        listShopProducts({
          data: { page: 1, pageSize: 4, featuredOnly: true },
        }),
        listShopProducts({
          data: {
            page: 1,
            pageSize: 4,
            filters: {
              ...emptyShopFilters,
              categories: ["Beads", "Fancy beads", "Raw materials"],
            },
          },
        }),
      ]);
      const isFeaturedAvailable = featuredResult.products.length > 0;
      const [trendingResult, recommendedResult] = await Promise.all([
        isFeaturedAvailable
          ? Promise.resolve(featuredResult)
          : listShopProducts({
              data: { page: 1, pageSize: 4, featuredOnly: false },
            }),
        listShopProducts({
          data: {
            page: isFeaturedAvailable ? 1 : 2,
            pageSize: 4,
            featuredOnly: false,
          },
        }),
      ]);
      return {
        reelViews: {},
        trendingProducts: trendingResult.products.map(toInventoryItem),
        recommendedProducts: recommendedResult.products.map(toInventoryItem),
        beadProducts: beadResult.products.map(toInventoryItem),
        productError: null,
      };
    } catch {
      return {
        reelViews: {},
        trendingProducts: [],
        recommendedProducts: [],
        beadProducts: [],
        productError: "We couldn't load products right now.",
      };
    }
  },
  component: HomePage,
});

function toCardProduct(item: {
  id: string;
  name: string;
  price: number;
  description: string;
  image: string;
  featured?: boolean;
  badge?: string;
}): Product {
  return {
    id: item.id,
    name: item.name,
    price: item.price,
    description: item.description,
    image: item.image,
    featured: item.featured,
    limitedEdition: item.badge?.toLowerCase().includes("limited") ?? false,
  };
}

function HomePage() {
  const {
    reelViews: initialViews,
    trendingProducts,
    recommendedProducts,
    beadProducts,
    productError,
  } = Route.useLoaderData();
  const [reelViews, setReelViews] = useState(initialViews);
  const [previewedReviewIndex, setPreviewedReviewIndex] = useState<
    number | null
  >(null);
  const reviewPreviewDialogRef = useRef<HTMLDialogElement>(null);
  const trending = useMemo(
    () => trendingProducts.map(toCardProduct),
    [trendingProducts],
  );
  const recommended = useMemo(
    () => recommendedProducts.map(toCardProduct),
    [recommendedProducts],
  );
  const categoryCards = useMemo(() => {
    const products = [
      ...trendingProducts,
      ...recommendedProducts,
      ...beadProducts,
    ];
    return DEFAULT_SHOP_CATEGORIES.map((category) => ({
      category,
      image:
        products.find(
          (product) => normalizeShopCategory(product.category) === category,
        )?.image ??
        CATEGORY_FALLBACK_IMAGES[category] ??
        HERO_IMAGE,
    }));
  }, [beadProducts, recommendedProducts, trendingProducts]);

  useEffect(() => {
    if (isStaticSite) return;
    let cancelled = false;
    void fetchInstagramReelViews()
      .then((views) => {
        if (!cancelled) setReelViews(views);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const dialog = reviewPreviewDialogRef.current;
    if (!dialog) return;

    if (previewedReviewIndex !== null && !dialog.open) {
      dialog.showModal();
    } else if (previewedReviewIndex === null && dialog.open) {
      dialog.close();
    }
  }, [previewedReviewIndex]);

  return (
    <PageLayout>
      <JsonLd data={faqJsonLd(homeFaqs)} />
      {/* Hero */}
      <section className="relative min-h-[85vh] overflow-hidden bg-blush-section">
        <img
          src={HERO_IMAGE}
          alt="Handcrafted jewelry worn with elegance"
          className="absolute inset-0 size-full object-cover object-[center_20%] md:object-[70%_20%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/70 to-white/25 md:via-white/60 md:to-transparent" />
        <div className="relative mx-auto grid min-h-[85vh] max-w-7xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:gap-8 md:px-8">
          <div className="max-w-xl">
            <p className="text-3xl font-bold uppercase leading-[1.1] tracking-[0.2em] text-burgundy md:text-4xl lg:text-5xl">
              {siteConfig.welcomeLine}
            </p>
            <h1 className="mt-4 font-serif text-base leading-relaxed text-burgundy md:text-lg">
              {siteConfig.tagline.replace(/\.$/, "")}
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-foreground/80 md:text-base">
              {siteConfig.description}
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/shop"
                className="inline-flex items-center justify-center bg-burgundy px-8 py-3.5 text-xs font-bold uppercase tracking-[0.15em] text-white transition-opacity hover:opacity-90"
              >
                Shop Now
              </Link>
              <Link
                to="/customize"
                className="inline-flex items-center justify-center border-2 border-burgundy px-8 py-3.5 text-xs font-bold uppercase tracking-[0.15em] text-burgundy transition-colors hover:bg-burgundy/5"
              >
                Customize Your Jewelry
              </Link>
            </div>
          </div>

          <div className="relative mx-auto hidden h-[28rem] w-full max-w-md md:block lg:h-[32rem] lg:max-w-lg">
            {HERO_FEATURED.map((item, index) => {
              const placements = [
                "left-0 top-6 z-10 w-[58%] rotate-[-6deg] animate-in fade-in slide-in-from-bottom-4 duration-700",
                "right-0 top-0 z-20 w-[62%] rotate-[4deg] animate-in fade-in slide-in-from-bottom-4 duration-700",
                "bottom-2 left-[18%] z-30 w-[64%] rotate-[-2deg] animate-in fade-in slide-in-from-bottom-4 duration-700",
              ] as const;
              return (
                <Link
                  key={item.id}
                  to="/shop"
                  className={`absolute overflow-hidden rounded-sm bg-white/50 shadow-[0_18px_40px_rgba(90,20,50,0.16)] ring-1 ring-white/80 transition-transform duration-500 hover:-translate-y-1 hover:rotate-0 ${placements[index]}`}
                  style={{ animationDelay: `${150 + index * 140}ms` }}
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="aspect-[4/5] size-full object-cover"
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-label="Rachel Paradise shopping highlights"
        className="overflow-hidden border-y border-gold/20 bg-[#fffaf4] py-3"
      >
        <div className="announcement-marquee">
          <div className="announcement-marquee-track flex w-max items-center">
            {[...BRAND_PROMISES, ...BRAND_PROMISES].map((promise, index) => (
              <span
                key={`${promise}-${index}`}
                aria-hidden={index >= BRAND_PROMISES.length}
                className="flex items-center gap-3 px-6 text-[10px] font-semibold uppercase tracking-[0.2em] text-burgundy/80 md:px-9 md:text-xs"
              >
                <Gem className="size-3 shrink-0 text-gold" />
                {promise}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="top-categories-heading"
        className="bg-white py-8 md:py-14"
      >
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2
            id="top-categories-heading"
            className="text-3xl font-medium tracking-tight text-foreground md:text-4xl"
          >
            Top Categories
          </h2>
          <ul className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:mt-10 md:gap-x-6 md:gap-y-10 lg:grid-cols-4 xl:grid-cols-5">
            {categoryCards.map(({ category, image }, index) => (
              <li key={category} className="min-w-0">
                <Link to="/shop" search={{ category }} className="group block">
                  <img
                    src={image}
                    alt=""
                    loading={index < 4 ? "eager" : "lazy"}
                    className="aspect-square w-full rounded-xl object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="mt-3 flex items-center gap-2 px-1 text-lg leading-snug text-foreground md:mt-4 md:text-xl">
                    {category}
                    <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Trending Now */}
      <section className="bg-white py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2 className="text-center font-serif text-3xl text-burgundy md:text-4xl lg:text-5xl">
            Trending Now
          </h2>
          {productError ? (
            <p className="mt-12 text-center text-sm text-burgundy" role="alert">
              {productError}
            </p>
          ) : trending.length === 0 ? (
            <p className="mt-12 text-center text-sm text-muted-foreground">
              New pieces will appear here once added in Admin Inventory.
            </p>
          ) : (
            <div className="mt-12 grid auto-rows-fr items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {trending.map((product) => (
                <div key={product.id} className="h-full">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* The Artist's Palette: temporarily hidden
      <section className="bg-blush-section py-16 md:py-24">
        ...
      </section>
      */}

      {/* Recommended For You */}
      <section className="bg-white py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2 className="text-center font-serif text-3xl text-burgundy md:text-4xl lg:text-5xl">
            Recommended For You
          </h2>
          {recommended.length === 0 ? (
            <p className="mt-12 text-center text-sm text-muted-foreground">
              Recommendations will appear once products are in Admin Inventory.
            </p>
          ) : (
            <div className="mt-12 grid auto-rows-fr items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {recommended.map((product) => (
                <div key={`rec-${product.id}`} className="h-full">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <InstagramReelStrip reelViews={reelViews} />

      {/* Quick answers — AEO */}
      <section className="bg-blush-section py-16 md:py-20">
        <div className="mx-auto max-w-3xl px-4 md:px-8">
          <h2 className="text-center font-serif text-3xl text-burgundy md:text-4xl">
            Quick Answers
          </h2>
          <div className="mt-10 space-y-6">
            {homeFaqs.map((faq) => (
              <div key={faq.question}>
                <h3 className="font-serif text-xl text-burgundy">
                  {faq.question}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Our Philosophy */}
      <section className="bg-white py-16 md:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 md:px-8 lg:grid-cols-2 lg:items-center">
          <div className="overflow-hidden rounded-2xl">
            <img
              src={PHILOSOPHY_IMAGE}
              alt="Artisan crafting pearl jewelry"
              className="aspect-[4/5] w-full object-cover lg:aspect-auto lg:h-[560px]"
            />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-burgundy/70">
              Our Philosophy
            </p>
            <h2 className="mt-4 font-serif text-3xl leading-tight text-burgundy md:text-4xl lg:text-[2.5rem]">
              Beyond Jewelry: A Celebration of Your Story
            </h2>
            <p className="mt-6 leading-relaxed text-muted-foreground">
              At {siteConfig.brandName}, we believe that the most precious
              jewelry is the one you helped create. Every bead is a choice,
              every knot is a promise. Our artisans combine traditional
              techniques with your unique vision to create heirlooms that are as
              meaningful as they are beautiful.
            </p>
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <div>
                <h3 className="font-serif text-xl text-burgundy">
                  Ethically Sourced
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Every stone and metal is traced from mine to market with
                  integrity.
                </p>
              </div>
              <div>
                <h3 className="font-serif text-xl text-burgundy">
                  Handcrafted
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  No mass production. Each piece is assembled by hand in our
                  studio.
                </p>
              </div>
            </div>
            <Link
              to="/philosophy"
              className="mt-10 inline-flex bg-burgundy px-8 py-3.5 text-xs font-bold uppercase tracking-[0.15em] text-white transition-opacity hover:opacity-90"
            >
              Read Our Full Story
            </Link>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-blush-section py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2 className="text-center font-serif text-3xl text-burgundy md:text-4xl lg:text-5xl">
            What Our Clients Say
          </h2>
          <div
            role="region"
            aria-label="Customer review screenshots"
            className="review-marquee relative mt-12 overflow-hidden py-2"
          >
            <div className="review-marquee-track flex w-max gap-5">
              {(["a", "b"] as const).map((copy) => (
                <div
                  key={copy}
                  className="flex shrink-0 gap-5 pr-5"
                  aria-hidden={copy === "b" ? true : undefined}
                >
                  {CUSTOMER_REVIEW_IMAGES.map((image, index) => (
                    <button
                      type="button"
                      key={`${image}-${copy}`}
                      onClick={() => setPreviewedReviewIndex(index)}
                      tabIndex={copy === "b" ? -1 : undefined}
                      aria-label={`Preview customer review ${index + 1}`}
                      className="w-[200px] shrink-0 overflow-hidden rounded-2xl bg-white text-left shadow-md shadow-burgundy/5 transition-transform hover:-translate-y-1 sm:w-[220px]"
                    >
                      <img
                        src={image}
                        alt={`Customer review ${index + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="aspect-[3/4] w-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <dialog
            ref={reviewPreviewDialogRef}
            aria-label="Customer review preview"
            className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-transparent p-4 backdrop:bg-black/80"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                reviewPreviewDialogRef.current?.close();
              }
            }}
            onClose={() => setPreviewedReviewIndex(null)}
          >
            {previewedReviewIndex !== null ? (
              <div className="flex h-full w-full items-center justify-center">
                <button
                  type="button"
                  autoFocus
                  aria-label="Close review preview"
                  onClick={() => reviewPreviewDialogRef.current?.close()}
                  className="absolute right-5 top-5 rounded-full bg-white p-2 text-burgundy shadow-lg"
                >
                  <X aria-hidden="true" className="size-6" />
                </button>
                <img
                  src={CUSTOMER_REVIEW_IMAGES[previewedReviewIndex]}
                  alt={`Customer review ${previewedReviewIndex + 1} preview`}
                  className="max-h-[88dvh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
                />
              </div>
            ) : null}
          </dialog>
        </div>
      </section>

      {/* Join the Journal */}
      <section className="relative overflow-hidden">
        <img
          src={JOURNAL_IMAGE}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px]" />
        <div className="relative mx-auto max-w-2xl px-4 py-20 text-center md:px-8 md:py-28">
          <h2 className="font-serif text-3xl text-burgundy md:text-4xl lg:text-5xl">
            Join the Journal
          </h2>
          <p className="mt-5 font-serif text-lg leading-relaxed text-burgundy/80">
            Receive curated inspirations, early access to new collections, and
            stories from our studio.
          </p>
          <form className="mt-10" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="journal-email" className="sr-only">
              Email address
            </label>
            <input
              id="journal-email"
              type="email"
              placeholder="Your Email Address"
              className="w-full border-0 border-b-2 border-burgundy/30 bg-transparent py-3 text-center font-serif text-burgundy placeholder:text-burgundy/50 outline-none focus:border-burgundy"
            />
            <button
              type="submit"
              className="mt-8 w-full max-w-xs bg-burgundy px-8 py-3.5 text-xs font-bold uppercase tracking-[0.15em] text-white transition-opacity hover:opacity-90"
            >
              Subscribe
            </button>
          </form>
        </div>
      </section>
    </PageLayout>
  );
}
