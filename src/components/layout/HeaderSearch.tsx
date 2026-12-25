import { Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { formatPrice } from "@/lib/site-data";
import { staticInventoryItems } from "@/lib/static-catalog";
import { isStaticSite } from "@/lib/static-site";
import { searchShopProducts } from "@/lib/shop-search";
import { cn } from "@/lib/utils";
import { listShopProducts } from "@/server/products";

type SearchResult = {
  id: string;
  name: string;
  price: number;
  image: string;
};

export function HeaderSearch({ className }: { className?: string }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const searchQuery = query.trim();
    let cancelled = false;
    setResults([]);
    setSearchError(null);

    if (!searchQuery) {
      setSearchLoading(false);
      return;
    }

    if (isStaticSite) {
      setResults(searchShopProducts(staticInventoryItems, searchQuery, 6));
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);
    const timeout = setTimeout(() => {
      void listShopProducts({
        data: { page: 1, pageSize: 6, query: searchQuery },
      })
        .then((response) => {
          if (!cancelled) setResults(response.products);
        })
        .catch(() => {
          if (!cancelled)
            setSearchError(
              "Search is temporarily unavailable. Please try again.",
            );
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [query]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const goToShopSearch = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setOpen(false);
    navigate({ to: "/shop", search: { q: trimmed } });
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <label className="relative block">
        <span className="sr-only">Search pieces</span>
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-burgundy/50" />
        <input
          type="search"
          value={query}
          placeholder="Search pieces..."
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (results.length === 1) {
                setOpen(false);
                navigate({
                  to: "/shop/$productId",
                  params: { productId: results[0].id },
                });
                return;
              }
              goToShopSearch(query);
            }
            if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="w-full rounded-full border-0 bg-white/70 py-2 pl-9 pr-4 text-sm text-burgundy placeholder:text-burgundy/40 outline-none focus:bg-white focus:ring-2 focus:ring-burgundy/20"
        />
      </label>

      {open && query.trim().length > 0 && (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-[min(100vw-2rem,320px)] rounded-xl border border-border bg-white py-2 shadow-lg"
          role="listbox"
        >
          {searchLoading ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              Searching…
            </p>
          ) : searchError ? (
            <p className="px-4 py-3 text-sm text-burgundy" role="alert">
              {searchError}
            </p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              No pieces found.
            </p>
          ) : (
            results.map((product) => (
              <Link
                key={product.id}
                to="/shop/$productId"
                params={{ productId: product.id }}
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                }}
                className="flex items-center gap-3 px-3 py-2 hover:bg-blush-section"
                role="option"
              >
                <img
                  src={product.image}
                  alt=""
                  className="size-10 shrink-0 rounded-lg object-cover"
                  loading="lazy"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {product.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatPrice(product.price)}
                  </p>
                </div>
              </Link>
            ))
          )}
          {results.length > 0 && (
            <button
              type="button"
              onClick={() => goToShopSearch(query)}
              className="mt-1 w-full border-t border-border px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-burgundy hover:bg-blush-section"
            >
              View all results for &ldquo;{query.trim()}&rdquo;
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function MobileHeaderSearch() {
  const [visible, setVisible] = useState(false);

  if (!visible) {
    return (
      <button
        type="button"
        aria-label="Search"
        className="p-2 text-burgundy/80 hover:text-burgundy md:hidden"
        onClick={() => setVisible(true)}
      >
        <Search className="size-5" />
      </button>
    );
  }

  return (
    <div className="fixed inset-x-0 top-14 z-50 border-b border-border bg-blush-nav px-4 py-3 md:hidden">
      <HeaderSearch />
    </div>
  );
}
