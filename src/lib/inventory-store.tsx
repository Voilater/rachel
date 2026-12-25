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
  listProducts,
  updateProductById,
  type DbProduct,
} from "@/server/products";

export interface InventoryItem extends ShopProduct {
  stock: number;
  sku: string;
  weightGrams: number;
}

interface InventoryContextValue {
  products: InventoryItem[];
  ready: boolean;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getProduct: (id: string) => InventoryItem | undefined;
  addProduct: (
    input: Omit<InventoryItem, "id"> & { id?: string },
  ) => Promise<InventoryItem>;
  updateProduct: (id: string, patch: Partial<InventoryItem>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustStock: (id: string, delta: number) => Promise<void>;
  lowStockProducts: InventoryItem[];
  totalStock: number;
  inventoryValue: number;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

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

export function InventoryProvider({ children }: { children: ReactNode }) {
  // Live ecommerce: products come from Admin/MySQL only — never static dummies.
  const [products, setProducts] = useState<InventoryItem[]>(
    isStaticSite ? staticInventoryItems : [],
  );
  const [ready, setReady] = useState(isStaticSite);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingRequest = useRef<Promise<void> | null>(null);

  const refresh = useCallback(() => {
    if (isStaticSite) {
      setProducts(staticInventoryItems);
      setReady(true);
      setLoading(false);
      setError(null);
      return Promise.resolve();
    }
    if (loadingRequest.current) return loadingRequest.current;

    setLoading(true);
    setError(null);
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const request = (async () => {
      try {
        const rows = await Promise.race([
          listProducts(),
          new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
              () => reject(new Error("Product request timed out.")),
              30000,
            );
          }),
        ]);
        setProducts(rows.map(toInventoryItem));
      } catch {
        setError("We couldn't load inventory. Please try again.");
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        setLoading(false);
        setReady(true);
        loadingRequest.current = null;
      }
    })();
    loadingRequest.current = request;
    return request;
  }, []);

  const getProduct = useCallback(
    (id: string) => products.find((p) => p.id === id),
    [products],
  );

  const addProduct = useCallback(
    async (input: Omit<InventoryItem, "id"> & { id?: string }) => {
      const created = await createProduct({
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
      const item = toInventoryItem(created);
      setProducts((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
      return item;
    },
    [],
  );

  const updateProduct = useCallback(
    async (id: string, patch: Partial<InventoryItem>) => {
      const updated = await updateProductById({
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
      const item = toInventoryItem(updated);
      setProducts((prev) => prev.map((p) => (p.id === id ? item : p)));
    },
    [],
  );

  const deleteProduct = useCallback(async (id: string) => {
    await deleteProductById({ data: { id } });
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const adjustStock = useCallback(async (id: string, delta: number) => {
    const updated = await adjustProductStock({ data: { id, delta } });
    const item = toInventoryItem(updated);
    setProducts((prev) => prev.map((p) => (p.id === id ? item : p)));
  }, []);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock > 0 && p.stock <= 5),
    [products],
  );

  const totalStock = useMemo(
    () => products.reduce((sum, p) => sum + p.stock, 0),
    [products],
  );

  const inventoryValue = useMemo(
    () => products.reduce((sum, p) => sum + p.price * p.stock, 0),
    [products],
  );

  const value = useMemo(
    () => ({
      products,
      ready,
      loading,
      error,
      refresh,
      getProduct,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      lowStockProducts,
      totalStock,
      inventoryValue,
    }),
    [
      products,
      ready,
      loading,
      error,
      refresh,
      getProduct,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      lowStockProducts,
      totalStock,
      inventoryValue,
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
  useEffect(() => {
    if (!ctx.ready && !ctx.loading) void ctx.refresh();
  }, [ctx.ready, ctx.loading, ctx.refresh]);
  return ctx;
}
