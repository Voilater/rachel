import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { CustomizeForm } from "@/components/CustomizeForm";
import { PageLayout } from "@/components/layout/PageLayout";
import { toInventoryItem } from "@/lib/inventory-store";
import { staticInventoryItems } from "@/lib/static-catalog";
import { isStaticSite } from "@/lib/static-site";
import { siteConfig } from "@/lib/site-data";
import { buildPageHead } from "@/lib/seo";
import { getProductById } from "@/server/products";

export const Route = createFileRoute("/shop/$productId/customize")({
  head: () =>
    buildPageHead({
      title: "Customize This Piece",
      description: `Personalize a handcrafted jewelry piece from ${siteConfig.brandName}.`,
      path: "/shop",
      noIndex: true,
    }),
  loader: async ({ params }) => {
    if (isStaticSite) {
      return {
        product:
          staticInventoryItems.find((item) => item.id === params.productId) ??
          null,
        error: false,
      };
    }

    try {
      const product = await getProductById({ data: { id: params.productId } });
      return {
        product: product ? toInventoryItem(product) : null,
        error: false,
      };
    } catch {
      return { product: null, error: true };
    }
  },
  component: ProductCustomizePage,
});

function ProductCustomizePage() {
  const { productId } = Route.useParams();
  const { product, error } = Route.useLoaderData();

  if (error) {
    return (
      <PageLayout>
        <div className="mx-auto max-w-3xl px-4 py-20 text-center md:px-8">
          <p className="text-burgundy">
            We couldn&apos;t load this customization right now. Please try
            again.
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

  return (
    <PageLayout>
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-8 md:py-16">
        <p className="text-sm text-muted-foreground">
          <Link to="/shop" className="hover:text-burgundy">
            Shop
          </Link>
          <span className="mx-2">/</span>
          <Link
            to="/shop/$productId"
            params={{ productId: product.id }}
            className="hover:text-burgundy"
          >
            {product.name}
          </Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">Customize</span>
        </p>

        <header className="mt-6 text-center md:mt-8">
          <h1 className="text-4xl leading-tight text-burgundy md:text-5xl">
            Customize Your {product.name}
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground md:text-base">
            Personalize this piece with bead colors, charms, initials, and
            sizing.
          </p>
        </header>

        <CustomizeForm product={product} />
      </div>
    </PageLayout>
  );
}
