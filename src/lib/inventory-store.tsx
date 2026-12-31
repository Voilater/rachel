import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { staticInventoryItems } from "@/lib/static-catalog";
import { isStaticSite } from "@/lib/static-site";
import { DEFAULT_PRODUCT_WEIGHT_GRAMS } from "@/lib/order-totals";
import type { ShopCategory, ShopProduct } from "@/lib/site-data";
import {
  adjustProductStock,
  createProduct,
  deleteProductById,
  getProductById,
  listInventoryPage,
  updateProductById,
  type DbProduct,
} from "@/server/products";

export interface InventoryItem extends ShopProduct {
  stock: number;
  sku: string;
  weightGrams: number;
}

interface InventoryContextValue {
  /** The products on the current page (or every product when showAll). */
  products: InventoryItem[];
  /** Number of products matching the search, across all pages. */
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
  showAll: boolean;
  search: string;
  /** Every SKU in the catalog, for generating unique SKUs. */
  skus: string[];
  /** Every category used by a product. */
  categories: string[];
  ready: boolean;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  setPage: (page: number) => void;
  setShowAll: (showAll: boolean) => void;
  setSearch: (search: string) => void;
  /** Loads one product in full (main image and gallery) for editing. */
  loadProduct: (id: string) => Promise<InventoryItem | null>;
  addProduct: (
    input: Omit<InventoryItem, "id"> & { id?: string },
  ) => Promise<void>;
  updateProduct: (id: string, patch: Partial<InventoryItem>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustStock: (id: string, delta: number) => Promise<void>;
}

const InventoryContext = createContext<
  (InventoryContextValue & { start: () => void }) | null
>(null);

export function toInventoryItem(product: DbProduct): InventoryItem {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    category: product.category,
    price: product.price,
    stock: product.stock,
    weightGrams: product.weightGrams ?? DEFAULT_PRODUCT_WEIGHT_GRAMS,
    description: product.description,
    image: product.image,
    rating: product.rating,
    badge: product.badge,
    featured: product.featured,
    cartPrice: product.cartPrice,
    cartSubtitle: product.cartSubtitle,
    images: product.images,
    longDescription: product.longDescription,
    reviewCount: product.reviewCount,
    sizes: product.sizes,
    colors: product.colors,
  };
}

type InventoryQuery = { page: number; showAll: boolean; search: string };

function paginateStatic(q: InventoryQuery, pageSize: number) {
  const term = q.search.trim().toLowerCase();
  const matching = term
    ? staticInventoryItems.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.sku.toLowerCase().includes(term),
      )
    : staticInventoryItems;
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = q.showAll ? 1 : Math.min(q.page, pageCount);
  return {
    products: q.showAll
      ? matching
      : matching.slice((page - 1) * pageSize, page * pageSize),
    total: matching.length,
    page,
    pageCount,
    skus: staticInventoryItems.map((p) => p.sku),
    categories: [...new Set(staticInventoryItems.map((p) => p.category))],
  };
}

const STATIC_PAGE_SIZE = 10;

export function InventoryProvider({ children }: { children: ReactNode }) {
  // Live ecommerce: products come from Admin/MySQL only — never static dummies.
  const [query, setQuery] = useState<InventoryQuery>({
    page: 1,
    showAll: false,
    search: "",
  });
  const [products, setProducts] = useState<InventoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [pageSize, setPageSize] = useState(STATIC_PAGE_SIZE);
  const [skus, setSkus] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const queryRef = useRef(query);
  queryRef.current = query;

  const load = useCallback(async (q: InventoryQuery) => {
    const id = ++requestId.current;
    if (isStaticSite) {
      const result = paginateStatic(q, STATIC_PAGE_SIZE);
      setProducts(result.products);
      setTotal(result.total);
      setPageCount(result.pageCount);
      setSkus(result.skus);
      setCategories(result.categories);
      setReady(true);
      return;
    }

    setLoading(true);
    setError(null);
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        listInventoryPage({
          data: { page: q.page, showAll: q.showAll, query: q.search },
        }),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(
            () => reject(new Error("Product request timed out.")),
            30000,
          );
        }),
      ]);
      if (id !== requestId.current) return; // a newer request superseded this one
      setProducts(result.products.map(toInventoryItem));
      setTotal(result.total);
      setPageCount(result.pageCount);
      setPageSize(result.pageSize);
      setSkus(result.skus);
      setCategories(result.categories);
      if (result.page !== q.page && !q.showAll) {
        setQuery((current) => ({ ...current, page: result.page }));
      }
    } catch (err) {
      if (id !== requestId.current) return;
      const message = err instanceof Error ? err.message : "";
      setError(
        /sign-in|session/i.test(message)
          ? message
          : "We couldn't load inventory. Please try again.",
      );
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (id === requestId.current) {
        setLoading(false);
        setReady(true);
      }
    }
  }, []);

  const refresh = useCallback(() => load(queryRef.current), [load]);

  const setPage = useCallback((page: number) => {
    setQuery((current) => ({ ...current, page: Math.max(1, page) }));
  }, []);
  const setShowAll = useCallback((showAll: boolean) => {
    setQuery((current) => ({ ...current, showAll, page: 1 }));
  }, []);
  const setSearch = useCallback((search: string) => {
    setQuery((current) => ({ ...current, search, page: 1 }));
  }, []);

  const loadProduct = useCallback(async (id: string) => {
    if (isStaticSite) {
      return staticInventoryItems.find((p) => p.id === id) ?? null;
    }
    const row = await getProductById({ data: { id } });
    return row ? toInventoryItem(row) : null;
  }, []);

  const addProduct = useCallback(
    async (input: Omit<InventoryItem, "id"> & { id?: string }) => {
      await createProduct({
        data: {
          id: input.id,
          name: input.name,
          sku: input.sku,
          category: input.category as ShopCategory,
          price: input.price,
          stock: input.stock,
          description: input.description,
          image: input.image,
          images: input.images,
          rating: input.rating,
          badge: input.badge,
          featured: input.featured,
          cartPrice: input.cartPrice,
          cartSubtitle: input.cartSubtitle,
          weightGrams: input.weightGrams,
        },
      });
      // New products sort first, so show page 1 with the search cleared.
      const next = { ...queryRef.current, page: 1, search: "" };
      setQuery(next);
      await load(next);
    },
    [load],
  );

  const updateProduct = useCallback(
    async (id: string, patch: Partial<InventoryItem>) => {
      await updateProductById({
        data: {
          id,
          patch: {
            name: patch.name,
            sku: patch.sku,
            category: patch.category,
            price: patch.price,
            stock: patch.stock,
            description: patch.description,
            image: patch.image,
            images: patch.images,
            rating: patch.rating,
            badge: patch.badge,
            featured: patch.featured,
            cartPrice: patch.cartPrice,
            cartSubtitle: patch.cartSubtitle,
            weightGrams: patch.weightGrams,
          },
        },
      });
      await load(queryRef.current);
    },
    [load],
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      await deleteProductById({ data: { id } });
      await load(queryRef.current);
    },
    [load],
  );

  const adjustStock = useCallback(async (id: string, delta: number) => {
    const updated = await adjustProductStock({ data: { id, delta } });
    const item = toInventoryItem(updated);
    setProducts((prev) => prev.map((p) => (p.id === id ? item : p)));
  }, []);

  // Reload whenever the page, search or show-all choice changes (once the
  // inventory page has asked for data).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) void load(query);
  }, [load, query]);
  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    void load(queryRef.current);
  }, [load]);

  const value = useMemo(
    () => ({
      products,
      total,
      page: query.page,
      pageCount,
      pageSize,
      showAll: query.showAll,
      search: query.search,
      skus,
      categories,
      ready,
      loading,
      error,
      refresh,
      setPage,
      setShowAll,
      setSearch,
      loadProduct,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      start,
    }),
    [
      products,
      total,
      query,
      pageCount,
      pageSize,
      skus,
      categories,
      ready,
      loading,
      error,
      refresh,
      setPage,
      setShowAll,
      setSearch,
      loadProduct,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      start,
    ],
  );

  return (
    <InventoryContext.Provider value={value}>
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx)
    throw new Error("useInventory must be used within InventoryProvider");
  const { start } = ctx;
  useEffect(() => {
    start();
  }, [start]);
  return ctx;
}
