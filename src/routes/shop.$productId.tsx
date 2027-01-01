import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ChevronDown, Minus, Plus, Star } from "lucide-react";
import { useEffect, useState } from "react";

import { RecommendationCard } from "@/components/RecommendationCard";
import { TestimonialCard } from "@/components/TestimonialCard";
import { JsonLd } from "@/components/JsonLd";
import { PageLayout } from "@/components/layout/PageLayout";
import { useCart } from "@/lib/cart";
import { toInventoryItem, type InventoryItem } from "@/lib/inventory-store";
import { formatWeightGrams } from "@/lib/order-totals";
import { isTestOnlyProduct } from "@/lib/shop-filters";
import { breadcrumbJsonLd, buildPageHead, productJsonLd } from "@/lib/seo";
import {
  formatPrice,
  siteConfig,
  testimonials,
  type Product,
} from "@/lib/site-data";
import { cn } from "@/lib/utils";
import { getProductById, listShopProducts } from "@/server/products";
import { isStaticSite } from "@/lib/static-site";
import { staticInventoryItems } from "@/lib/static-catalog";

const JOURNAL_IMAGE = "/images/name-bracelet.png";
const CHARM_COLOR_OPTIONS = [
  { id: "pink", hex: "#ec4899", label: "Pink" },
  { id: "yellow", hex: "#facc15", label: "Yellow" },
  { id: "white", hex: "#ffffff", label: "White" },
  { id: "red", hex: "#dc2626", label: "Red" },
  { id: "violet", hex: "#8b5cf6", label: "Violet" },
];

function toRelatedProduct(item: InventoryItem): Product {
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

export const Route = createFileRoute("/shop/$productId")({
  loader: async ({ params }) => {
    if (isStaticSite) {
      const product =
        staticInventoryItems.find((p) => p.id === params.productId) ?? null;
      return {
        product,
        imageUrl: product?.image ?? null,
        related: staticInventoryItems
          .filter(
            (item) => item.id !== params.productId && !isTestOnlyProduct(item),
          )
          .slice(0, 4)
          .map(toRelatedProduct),
        error: false,
        relatedError: false,
      };
    }
    let row: Awaited<ReturnType<typeof getProductById>>;
    try {
      row = await getProductById({ data: { id: params.productId } });
    } catch {
      return {
        product: null,
        imageUrl: null,
        related: [],
        error: true,
        relatedError: false,
      };
    }
    if (!row) {
      return {
        product: null,
        imageUrl: null,
        related: [],
        error: false,
        relatedError: false,
      };
    }
    try {
      const related = await listShopProducts({
        data: { page: 1, pageSize: 4, excludeProductId: params.productId },
      });
      return {
        product: toInventoryItem(row),
        imageUrl: row.imageUrl,
        related: related.products.map((item) =>
          toRelatedProduct(toInventoryItem(item)),
        ),
        error: false,
        relatedError: false,
      };
    } catch {
      return {
        product: toInventoryItem(row),
        imageUrl: row.imageUrl,
        related: [],
        error: false,
        relatedError: true,
      };
    }
  },
  head: ({ loaderData, params }) => {
    const product = loaderData?.product;
    if (!product) {
      return buildPageHead({
        title: `Product`,
        description: `Shop handcrafted jewelry from ${siteConfig.brandName}.`,
        path: `/shop/${params.productId}`,
      });
    }
    return buildPageHead({
      title: product.name,
      description: product.description.slice(0, 160),
      path: `/shop/${product.id}`,
      image: loaderData?.imageUrl ?? undefined,
      type: "product",
      keywords: [
        product.name,
        product.category,
        "Rachel Paradise",
        "handcrafted jewelry",
        "buy online",
      ],
    });
  },
  component: ProductDetailPage,
});

function ProductDetailPage() {
  const loaderData = Route.useLoaderData();
  const { addItem } = useCart();
  const foundProduct = loaderData.product ?? undefined;
  const product = isTestOnlyProduct(foundProduct ?? {})
    ? undefined
    : foundProduct;
  // Colour options switched off for now. To show them again, restore:
  // const productOptions = CHARM_COLOR_OPTIONS;
  const productOptions: typeof CHARM_COLOR_OPTIONS = [];
  const related: Product[] = loaderData.related;
  const [activeImage, setActiveImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState(CHARM_COLOR_OPTIONS[0].id);
  const [selectedSize, setSelectedSize] = useState('Medium (7.0")');
  const [quantity, setQuantity] = useState(1);
  const selectedOption = productOptions.find(
    (option) => option.id === selectedColor,
  );

  useEffect(() => {
    if (!product) return;
    setSelectedColor(CHARM_COLOR_OPTIONS[0].id);
    setSelectedSize(
      product.sizes?.[1] ?? product.sizes?.[0] ?? 'Medium (7.0")',
    );
    setActiveImage(0);
  }, [product]);

  if (loaderData.error) {
    return (
      <PageLayout>
        <div className="mx-auto max-w-7xl px-4 py-20 text-center md:px-8">
          <p className="text-burgundy">
            We couldn&apos;t load this piece right now. Please try again.
          </p>
          <Link
            to="/shop"
            className="mt-5 inline-flex rounded-lg bg-burgundy px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
          >
            Browse the collection
          </Link>
        </div>
      </PageLayout>
    );
  }

  if (!product) {
    throw notFound();
  }

  const images = [
    ...new Set([product.image, ...(product.images ?? [])].filter(Boolean)),
  ];

  return (
    <PageLayout>
      <JsonLd
        data={[
          productJsonLd({
            id: product.id,
            name: product.name,
            description: product.description,
            image: loaderData.imageUrl ?? "",
            price: product.price,
            weightGrams: product.weightGrams,
            sku: product.sku,
            category: product.category,
            rating: product.rating,
            reviewCount: product.reviewCount,
            stock: product.stock,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Shop", path: "/shop" },
            { name: product.name, path: `/shop/${product.id}` },
          ]),
        ]}
      />
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        <p className="text-sm text-muted-foreground">
          <Link to="/shop" className="hover:text-burgundy">
            Shop
          </Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">{product.name}</span>
        </p>

        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14">
          {/* Gallery */}
          <div>
            <div className="overflow-hidden rounded-2xl bg-image-tint">
              <img
                src={images[activeImage]}
                alt={product.name}
                className="aspect-square w-full object-cover"
              />
            </div>
            <div className="mt-4 grid grid-cols-4 gap-3">
              {images.map((src, index) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  className={cn(
                    "overflow-hidden rounded-xl border-2 bg-image-tint transition-colors",
                    activeImage === index
                      ? "border-burgundy"
                      : "border-transparent",
                  )}
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src={src}
                    alt=""
                    className="aspect-square w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Product info */}
          <div>
            <h1 className="font-serif text-3xl text-burgundy md:text-4xl lg:text-5xl">
              {product.name}
            </h1>
            <div className="mt-3 flex items-center gap-2 text-sm">
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className="size-4 fill-burgundy text-burgundy"
                  />
                ))}
              </div>
              <span className="font-medium text-foreground">
                {product.rating}/5
              </span>
              {product.reviewCount && (
                <span className="text-muted-foreground">
                  ({product.reviewCount} reviews)
                </span>
              )}
            </div>
            <p className="mt-5 font-serif text-3xl font-semibold text-burgundy">
              {formatPrice(product.price)}
              {product.cartSubtitle?.startsWith("per ") && (
                <span className="text-lg font-normal text-muted-foreground">
                  {" "}
                  / {product.cartSubtitle.replace(/^per /, "")}
                </span>
              )}
            </p>
            {product.weightGrams ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Product weight: {formatWeightGrams(product.weightGrams)}
              </p>
            ) : null}
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {product.longDescription ?? product.description}
            </p>

            {productOptions.length > 0 && (
              <div className="mt-8">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    Choose an option
                  </p>
                  <span className="rounded-full border border-burgundy/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.15em] text-burgundy">
                    Options
                  </span>
                </div>
                <div
                  className="mt-4 flex flex-wrap gap-3"
                  role="group"
                  aria-label="Product options"
                >
                  {productOptions.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selectedColor === option.id}
                      onClick={() => setSelectedColor(option.id)}
                      className={cn(
                        "inline-flex min-w-24 items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors",
                        selectedColor === option.id
                          ? "border-burgundy bg-blush-card text-burgundy ring-1 ring-burgundy"
                          : "border-border bg-white text-foreground hover:border-burgundy/50",
                      )}
                    >
                      <span
                        className={cn(
                          "size-3.5 rounded-full border border-black/15",
                          option.id === "white" && "border-border",
                        )}
                        style={{ backgroundColor: option.hex }}
                        aria-hidden="true"
                      />
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {product.sizes && product.sizes.length > 0 && (
              <div className="mt-6">
                <label className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Size
                </label>
                <div className="relative mt-2">
                  <select
                    value={selectedSize}
                    onChange={(e) => setSelectedSize(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-border bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
                  >
                    {product.sizes.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            )}

            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Quantity
              </p>
              <div className="mt-2 flex w-fit items-center rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-4 py-3 text-muted-foreground hover:text-burgundy"
                  aria-label="Decrease quantity"
                >
                  <Minus className="size-4" />
                </button>
                <span className="min-w-[2rem] text-center text-sm font-medium">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-4 py-3 text-muted-foreground hover:text-burgundy"
                  aria-label="Increase quantity"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                addItem(product, {
                  size: selectedSize,
                  colorId: selectedOption ? selectedColor : "default",
                  quantity,
                  ...(selectedOption
                    ? { subtitle: `Option: ${selectedOption.label}` }
                    : {}),
                })
              }
              className="w-full rounded-xl bg-burgundy py-4 text-xs font-bold uppercase tracking-[0.2em] text-white transition-opacity hover:opacity-90"
            >
              Add to Cart
            </button>
            <Link
              to="/shop/$productId/customize"
              params={{ productId: product.id }}
              className="mt-4 flex w-full items-center justify-center rounded-xl border-2 border-burgundy py-4 text-xs font-bold uppercase tracking-[0.2em] text-burgundy transition-colors hover:bg-burgundy/5"
            >
              Customize This Piece
            </Link>
          </div>
        </div>
      </div>

      {/* You May Also Love */}
      <section className="bg-white py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2 className="font-serif text-3xl text-foreground md:text-4xl">
            You May Also Love
          </h2>
          <p className="mt-2 text-muted-foreground">
            Complete your look with matching handcrafted pieces.
          </p>
          {loaderData.relatedError && (
            <p className="mt-4 text-sm text-burgundy" role="alert">
              Recommendations couldn&apos;t be loaded right now.
            </p>
          )}
          <div className="mt-10 grid auto-rows-fr grid-cols-2 items-stretch gap-3 sm:gap-6 lg:grid-cols-4">
            {related.map((p, i) => (
              <div key={p.id} className="h-full">
                <RecommendationCard product={p} featured={i === 0} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-blush-section py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2 className="text-center font-serif text-3xl text-burgundy md:text-4xl">
            What Our Clients Say
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {testimonials.map((t) => (
              <TestimonialCard key={t.id} testimonial={t} />
            ))}
          </div>
        </div>
      </section>

      {/* Connect Us / Journal */}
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
          <h2 className="font-serif text-3xl text-burgundy md:text-4xl">
            Connect Us
          </h2>
          <p className="mt-5 font-serif text-lg leading-relaxed text-burgundy/80">
            Receive curated inspirations, early access to new collections, and
            stories from our studio.
          </p>
          <form className="mt-10" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="pdp-email" className="sr-only">
              Email
            </label>
            <input
              id="pdp-email"
              type="email"
              placeholder="Your Email Address"
              className="w-full border-0 border-b-2 border-burgundy/30 bg-transparent py-3 text-center font-serif text-burgundy placeholder:text-burgundy/50 outline-none focus:border-burgundy"
            />
            <button
              type="submit"
              className="mt-8 w-full max-w-xs bg-burgundy px-8 py-3.5 text-xs font-bold uppercase tracking-[0.15em] text-white hover:opacity-90"
            >
              Subscribe
            </button>
          </form>
        </div>
      </section>
    </PageLayout>
  );
}
