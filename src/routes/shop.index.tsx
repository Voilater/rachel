import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ShopFilters } from "@/components/ShopFilters";
import { ShopProductCard } from "@/components/ShopProductCard";
import { PageLayout } from "@/components/layout/PageLayout";
import {
  emptyShopFilters,
  filterShopProducts,
  isTestOnlyProduct,
  type ShopFilterState,
} from "@/lib/shop-filters";
import { searchShopProducts } from "@/lib/shop-search";
import { toInventoryItem, type InventoryItem } from "@/lib/inventory-store";
import { staticInventoryItems } from "@/lib/static-catalog";
import { isStaticSite } from "@/lib/static-site";
import { siteConfig } from "@/lib/site-data";
import { listShopProducts, type ShopSortOption } from "@/server/products";
import { buildPageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

const PER_PAGE = 9;
const SORT_OPTIONS: ShopSortOption[] = [
  "Featured",
  "Price: Low to High",
  "Price: High to Low",
  "Newest",
];

interface ShopPageData {
  products: InventoryItem[];
  total: number;
  categories: string[];
  error: string | null;
}

export const Route = createFileRoute("/shop/")({
  head: () =>
    buildPageHead({
      title: `Shop Handcrafted Jewelry`,
      description:
        "Browse Rachel Paradise bracelets, chains, beads, earrings, and custom jewelry — handcrafted pieces ready to shop online.",
      path: "/shop",
      keywords: [
        "shop jewelry",
        "buy bracelets online",
        "handcrafted beads",
        "Rachel Paradise shop",
      ],
    }),
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search.q === "string" && search.q ? { q: search.q } : {}),
    ...(typeof search.category === "string" && search.category
      ? { category: search.category }
      : {}),
  }),
  loaderDeps: ({ search }) => ({
    query: search.q ?? "",
    category: search.category,
  }),
  loader: async ({ deps }): Promise<ShopPageData> => {
    if (isStaticSite) {
      const products = staticInventoryItems.filter(
        (product) => !deps.category || product.category === deps.category,
      );
      return {
        products,
        total: products.length,
        categories: [
          ...new Set(staticInventoryItems.map((product) => product.category)),
        ],
        error: null,
      };
    }

    try {
      const result = await listShopProducts({
        data: {
          page: 1,
          pageSize: PER_PAGE,
          query: deps.query,
          filters: {
            ...emptyShopFilters,
            categories: deps.category ? [deps.category] : [],
          },
        },
      });
      return {
        ...result,
        products: result.products.map(toInventoryItem),
        error: null,
      };
    } catch {
      return {
        products: [],
        total: 0,
        categories: [],
        error: "We couldn't load the collection. Please try again.",
      };
    }
  },
  component: ShopPage,
});

function ShopPage() {
  const loaderData = Route.useLoaderData();
  const { q: searchQuery = "", category: categoryQuery } = Route.useSearch();
  const [filters, setFilters] = useState<ShopFilterState>({
    ...emptyShopFilters,
    categories: categoryQuery ? [categoryQuery] : [],
  });
  const [sortBy, setSortBy] = useState<ShopSortOption>("Featured");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [results, setResults] = useState<ShopPageData>(loaderData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(loaderData.error);
  const [loadedQuery, setLoadedQuery] = useState(searchQuery);
  const [loadedCategory, setLoadedCategory] = useState(categoryQuery);

  useEffect(() => {
    setPage(1);
    setFilters({
      ...emptyShopFilters,
      categories: categoryQuery ? [categoryQuery] : [],
    });
    setSortBy("Featured");
    setResults(loaderData);
    setError(loaderData.error);
    setLoadedQuery(searchQuery);
    setLoadedCategory(categoryQuery);
  }, [categoryQuery, loaderData, searchQuery]);

  useEffect(() => {
    if (isStaticSite) return;
    if (
      page === 1 &&
      filters.categories.length === (categoryQuery ? 1 : 0) &&
      (!categoryQuery || filters.categories[0] === categoryQuery) &&
      Object.entries(filters).every(
        ([key, values]) => key === "categories" || values.length === 0,
      ) &&
      sortBy === "Featured" &&
      loadedQuery === searchQuery &&
      loadedCategory === categoryQuery
    ) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    void listShopProducts({
      data: { page, pageSize: PER_PAGE, query: searchQuery, filters, sortBy },
    })
      .then((result) => {
        if (cancelled) return;
        setResults({
          ...result,
          products: result.products.map(toInventoryItem),
          error: null,
        });
      })
      .catch(() => {
        if (!cancelled)
          setError("We couldn't load the collection. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    categoryQuery,
    filters,
    loadedCategory,
    loadedQuery,
    page,
    searchQuery,
    sortBy,
  ]);

  const products = loaderData.products.filter(
    (product) => !isTestOnlyProduct(product),
  );
  const staticFiltered = useMemo(() => {
    if (!isStaticSite) return [];
    let list = filterShopProducts(products, filters);
    if (searchQuery.trim()) {
      const ids = new Set(
        searchShopProducts(list, searchQuery, 500).map((product) => product.id),
      );
      list = list.filter((product) => ids.has(product.id));
    }
    switch (sortBy) {
      case "Price: Low to High":
        return [...list].sort((a, b) => a.price - b.price);
      case "Price: High to Low":
        return [...list].sort((a, b) => b.price - a.price);
      case "Newest":
        return [...list].sort(
          (a, b) => (b.badge ? -1 : 1) - (a.badge ? -1 : 1),
        );
      default:
        return [...list].sort(
          (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0),
        );
    }
  }, [filters, products, searchQuery, sortBy]);
  const totalProducts = isStaticSite ? staticFiltered.length : results.total;
  const activeFilterCount =
    filters.categories.length +
    filters.priceRanges.length +
    filters.colors.length +
    filters.materials.length +
    filters.occasions.length +
    filters.availability.length;
  const totalPages = Math.max(1, Math.ceil(totalProducts / PER_PAGE));
  const pageItems = isStaticSite
    ? staticFiltered.slice((page - 1) * PER_PAGE, page * PER_PAGE)
    : results.products;
  const categories = isStaticSite
    ? products.map((product) => product.category)
    : results.categories;
  const showLoading = loading && results.products.length === 0 && !error;

  const handleFiltersChange = (next: ShopFilterState) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <PageLayout>
      {showLoading ? (
        <div className="mx-auto max-w-7xl px-4 py-20 text-center text-muted-foreground md:px-8">
          Loading collection…
        </div>
      ) : error && results.products.length === 0 ? (
        <div className="mx-auto max-w-7xl px-4 py-20 text-center md:px-8">
          <p className="text-burgundy">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-burgundy px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-serif text-4xl text-burgundy md:text-5xl">
                Shop
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {totalProducts} handcrafted pieces
                {searchQuery.trim() ? ` matching “${searchQuery.trim()}”` : ""}
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Sort by:
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(event) => {
                    setSortBy(event.target.value as ShopSortOption);
                    setPage(1);
                  }}
                  className="appearance-none rounded-lg border border-border bg-white py-2 pl-4 pr-10 text-sm text-foreground outline-none focus:ring-2 focus:ring-burgundy/20"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </label>
          </div>

          <div className="mt-6 lg:hidden">
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="shop-filters-panel"
              onClick={() => setFiltersOpen((open) => !open)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-burgundy/40 hover:text-burgundy"
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              {filtersOpen ? "Hide filters" : "Filters"}
              {activeFilterCount > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-burgundy text-xs text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-6 lg:mt-10 lg:flex-row lg:items-start lg:gap-10">
            <div
              id="shop-filters-panel"
              className={cn(
                "w-full shrink-0 lg:w-64",
                filtersOpen ? "block" : "hidden lg:block",
              )}
            >
              <ShopFilters
                filters={filters}
                onChange={handleFiltersChange}
                categories={categories}
              />
            </div>

            <div className="min-w-0 flex-1">
              {loading && results.products.length > 0 && (
                <p
                  className="mb-4 text-sm text-muted-foreground"
                  aria-live="polite"
                >
                  Updating collection…
                </p>
              )}
              {error && (
                <p
                  className="mb-4 text-center text-sm text-burgundy"
                  role="alert"
                >
                  {error}
                </p>
              )}
              {pageItems.length === 0 ? (
                <p className="py-20 text-center text-muted-foreground">
                  No pieces match your filters. Try adjusting your selection.
                </p>
              ) : (
                <div className="grid auto-rows-fr grid-cols-2 gap-x-3 gap-y-8 sm:gap-8 xl:grid-cols-3">
                  {pageItems.map((product) => (
                    <ShopProductCard key={product.id} product={product} />
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <nav
                  className="mt-12 flex flex-wrap items-center justify-center gap-1 sm:gap-2"
                  aria-label="Pagination"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
                    disabled={page === 1 || loading}
                    className="flex size-8 sm:size-9 items-center justify-center rounded-full border border-border text-sm disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    ‹
                  </button>
                  {getPageItems(page, totalPages).map((number, index) =>
                    number === null ? (
                      <span
                        key={`gap-${index}`}
                        className="flex size-8 sm:size-9 items-center justify-center text-sm text-muted-foreground"
                        aria-hidden="true"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={number}
                        type="button"
                        onClick={() => setPage(number)}
                        disabled={loading}
                        className={cn(
                          "flex size-8 sm:size-9 items-center justify-center rounded-full text-sm font-medium transition-colors",
                          page === number
                            ? "bg-burgundy text-white"
                            : "text-muted-foreground hover:text-burgundy",
                        )}
                        aria-current={page === number ? "page" : undefined}
                      >
                        {number}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPage((current) => Math.min(totalPages, current + 1))
                    }
                    disabled={page === totalPages || loading}
                    className="flex size-8 sm:size-9 items-center justify-center rounded-full border border-border text-sm disabled:opacity-40"
                    aria-label="Next page"
                  >
                    ›
                  </button>
                </nav>
              )}
            </div>
          </div>
        </div>
      )}
    </PageLayout>
  );
}

/**
 * Page numbers to show: the first and last page, and the pages next to the
 * current one, with null where pages are skipped (shown as "…").
 */
function getPageItems(current: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (current >= total - 2)
    [total - 3, total - 2, total - 1].forEach((p) => pages.add(p));
  const sorted = [...pages]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const items: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) items.push(null);
    items.push(p);
  });
  return items;
}
