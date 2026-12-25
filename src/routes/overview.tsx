import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { ProductCard } from "@/components/ProductCard";
import { PageLayout } from "@/components/layout/PageLayout";
import { toInventoryItem } from "@/lib/inventory-store";
import { staticInventoryItems } from "@/lib/static-catalog";
import { isStaticSite } from "@/lib/static-site";
import { siteConfig, type Product } from "@/lib/site-data";
import { buildPageHead } from "@/lib/seo";
import { listShopProducts } from "@/server/products";

export const Route = createFileRoute("/overview")({
  head: () =>
    buildPageHead({
      title: "Collection Overview",
      description:
        "Explore Rachel Paradise signature necklaces, bracelets, and bead collections, handcrafted to elevate everyday style.",
      path: "/overview",
    }),
  loader: async () => {
    if (isStaticSite) return staticInventoryItems.slice(0, 12);
    const result = await listShopProducts({ data: { page: 1, pageSize: 12 } });
    return result.products.map(toInventoryItem);
  },
  component: OverviewPage,
});

function OverviewPage() {
  const products = Route.useLoaderData();

  const collection = useMemo((): Product[] => {
    return products.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      description: p.description,
      image: p.image,
      featured: p.featured,
      limitedEdition: p.badge?.toLowerCase().includes("limited") ?? false,
    }));
  }, [products]);

  return (
    <PageLayout>
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <h1 className="text-center font-serif text-4xl text-burgundy md:text-5xl">
          Collection Overview
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-center text-muted-foreground">
          Explore our signature necklaces, bracelets, and bead collections —
          each designed to elevate everyday elegance.
        </p>
        {collection.length === 0 ? (
          <p className="mt-14 text-center text-sm text-muted-foreground">
            No products yet — add pieces in Admin Inventory.
          </p>
        ) : (
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {collection.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </PageLayout>
  );
}
