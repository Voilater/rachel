import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Gem, Truck, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { InstagramReelStrip } from "@/components/InstagramReelStrip";
import { ProductCard } from "@/components/ProductCard";
import { PageLayout } from "@/components/layout/PageLayout";
import { HeroBanner } from "@/components/home/HeroBanner";
import { emptyShopFilters } from "@/lib/shop-filters";
import { toInventoryItem } from "@/lib/inventory-store";
import { normalizeShopCategory } from "@/lib/shop-categories";
import {
  FREE_SHIPPING_PROMO,
  isFreeShippingPromoActive,
} from "@/lib/promotions";
import { staticInventoryItems } from "@/lib/static-catalog";
import { getStaticReelViews } from "@/lib/static-reel-views";
import { isStaticSite } from "@/lib/static-site";
import { siteConfig, type Product } from "@/lib/site-data";
import { fetchInstagramReelViews } from "@/server/instagram";
import { listShopProducts } from "@/server/products";
import { aeoAnswers, buildPageHead, faqJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";

const HERO_IMAGE = "/images/hero.png";
const PHILOSOPHY_IMAGE = "/images/philosophy-rachel.webp";
const JOURNAL_IMAGE = "/images/hero.png";
const HERO_PORTRAIT = {
  name: "Portrait for Rachel Paradise",
  image: "/images/hero-feature-3.jpeg",
};

const BEAD_CATEGORIES = new Set(["Beads", "Fancy beads", "Raw materials"]);
const BRAND_PROMISES = [
  "Handcrafted with love",
  "Secure checkout",
  "Shipping across India",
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
  "Glass beads": "/images/hero-feature-2.png",
  Custom: "/images/name-bracelet.png",
};
// Fixed cover photos for "Top Categories" cards; these win over product photos.
const CATEGORY_COVER_IMAGES: Record<string, string> = {
  Beads: "/images/category-beads.webp",
  Charms: "/images/category-charms.webp",
  "Raw materials": "/images/category-raw-materials.webp",
  "Fancy beads": "/images/category-fancy-beads.webp",
  Miniature: "/images/category-miniature.webp",
  "Anti tarnish": "/images/category-anti-tarnish.webp",
  "Glass beads": "/images/category-glass-beads.webp",
  Earrings: "/images/category-earrings.webp",
  Chain: "/images/category-chain.webp",
  Bracelets: "/images/category-bracelets.webp",
};
// Order of the "Top Categories" cards on the homepage.
const HOME_CATEGORY_ORDER = [
  "Beads",
  "Charms",
  "Raw materials",
  "Fancy beads",
  "Miniature",
  "Anti tarnish",
  "Glass beads",
  "Bracelets",
  "Chain",
  "Earrings",
] as const;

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
      image: HERO_PORTRAIT.image,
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
    return HOME_CATEGORY_ORDER.map((category) => ({
      category,
      image:
        CATEGORY_COVER_IMAGES[category] ??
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
      {isFreeShippingPromoActive() && (
        <section
          aria-label="New Year offer"
          className="overflow-hidden bg-burgundy py-2.5 text-white"
        >
          <p className="sr-only">{FREE_SHIPPING_PROMO.banner}</p>
          <div className="announcement-marquee" aria-hidden="true">
            <div className="announcement-marquee-track flex w-max items-center">
              {Array.from({ length: 8 }, (_, index) => (
                <span
                  key={index}
                  className="flex items-center gap-3 px-6 text-[11px] font-bold uppercase tracking-[0.18em] md:px-10 md:text-xs"
                >
                  <Truck className="size-4 shrink-0" />
                  {FREE_SHIPPING_PROMO.banner}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}
      <HeroBanner />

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
            <div className="mt-8 grid auto-rows-fr grid-cols-2 items-stretch gap-3 sm:mt-12 sm:gap-6 lg:grid-cols-4">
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

      {/* Our Products */}
      <section className="bg-white py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2 className="text-center font-serif text-3xl text-burgundy md:text-4xl lg:text-5xl">
            Our Products
          </h2>
          {recommended.length === 0 ? (
            <p className="mt-12 text-center text-sm text-muted-foreground">
              Products will appear once they are in Admin Inventory.
            </p>
          ) : (
            <div className="mt-8 grid auto-rows-fr grid-cols-2 items-stretch gap-3 sm:mt-12 sm:gap-6 lg:grid-cols-4">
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

      {/* About Us */}
      <section
        aria-labelledby="home-about-title"
        className="bg-white py-16 md:py-24"
      >
        <div className="mx-auto grid max-w-7xl gap-12 px-4 md:px-8 lg:grid-cols-2 lg:items-start">
          <div className="lg:sticky lg:top-24">
            <img
              src={PHILOSOPHY_IMAGE}
              alt="Saranya Rachel making handmade jewellery at the Rachel Paradise stall"
              className="mx-auto aspect-[1179/1585] w-full max-w-lg rounded-2xl object-cover"
              loading="lazy"
              width={1179}
              height={1585}
            />
          </div>
          <div>
            <h2
              id="home-about-title"
              className="font-serif text-3xl leading-tight text-burgundy md:text-4xl lg:text-[2.5rem]"
            >
              About Us – {siteConfig.brandName}
            </h2>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.25em] text-burgundy/70">
              A Dream Created with Love, Passion &amp; Determination ❤️
            </p>
            <div className="mt-6 space-y-4 leading-relaxed text-muted-foreground">
              <p>
                Hello! I’m Saranya Rachel, the founder and creative mind behind{" "}
                {siteConfig.brandName}, a handmade jewellery and accessories
                brand.
              </p>
              <p>
                My journey started with a simple dream and a passion for
                creativity. For the past 2 years, I have been working with love
                and dedication to turn that dream into a growing business.
              </p>
              <p>
                As a woman entrepreneur, my journey has been filled with
                learning, challenges, hard work, and countless little
                achievements. Building something of my own was never just about
                starting a business; it was about believing in myself, following
                my passion, and proving that a woman’s dreams deserve a place in
                this world.
              </p>
              <p>
                At {siteConfig.brandName}, every product is thoughtfully created
                and handmade with love, patience, and attention to detail. From
                beautiful beaded jewellery to unique watches, bracelets,
                necklaces, anklets, and customized accessories, every creation
                carries a little piece of my creativity.
              </p>
              <p>
                Over these two years, the love and support of our customers have
                helped {siteConfig.brandName} grow into a beautiful community.
                Completing 1,000+ orders and reaching customers across India is
                one of the proudest parts of my journey.
              </p>
            </div>

            <h3 className="mt-10 font-serif text-2xl text-burgundy">
              My Vision
            </h3>
            <div className="mt-4 space-y-4 leading-relaxed text-muted-foreground">
              <p>
                My dream is to make {siteConfig.brandName} a trusted and loved
                handmade brand, where creativity meets quality and
                affordability.
              </p>
              <p>
                I believe that even the smallest dream can grow into something
                beautiful when we have the courage to start and the
                determination to continue.
              </p>
              <p className="font-medium text-burgundy">
                This is not just my business. This is my dream, my passion, and
                my identity.
              </p>
              <p>Thank you for being a part of my journey.</p>
            </div>

            <div className="mt-8 border-l-2 border-burgundy/40 pl-5">
              <p className="text-sm text-muted-foreground">With Love,</p>
              <p className="mt-1 font-serif text-xl text-burgundy">
                Saranya Rachel
              </p>
              <p className="text-sm text-muted-foreground">
                Founder &amp; Creative Designer, {siteConfig.brandName}
              </p>
            </div>

            <p className="mt-8 rounded-2xl bg-blush-section px-6 py-4 text-center font-serif text-lg italic text-burgundy">
              “Every Piece is Handmade with Love and Care Only.” ❤️
            </p>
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
                  loading="lazy"
                  decoding="async"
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
          loading="lazy"
          decoding="async"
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
