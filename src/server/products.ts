import { createServerFn } from "@tanstack/react-start";

import type { ShopCategory } from "@/lib/shop-categories";
import {
  DEFAULT_PRODUCT_WEIGHT_GRAMS,
  MAX_PRODUCT_WEIGHT_GRAMS,
} from "@/lib/order-totals";
import {
  emptyShopFilters,
  filterShopProducts,
  isTestOnlyProduct,
  type ShopFilterState,
} from "@/lib/shop-filters";
import { searchShopProducts } from "@/lib/shop-search";
import { normalizeShopCategory } from "@/lib/shop-categories";
import { execute, query, queryOne } from "@/server/db";

export type ShopSortOption =
  "Featured" | "Price: Low to High" | "Price: High to Low" | "Newest";

type ShopProductsRequest = {
  page: number;
  pageSize: number;
  query?: string;
  filters?: ShopFilterState;
  sortBy?: ShopSortOption;
  excludeProductId?: string;
  featuredOnly?: boolean;
};

export interface ProductRow {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  description: string;
  image: string;
  rating: number;
  badge: string | null;
  featured: boolean;
  cart_price: number | null;
  cart_subtitle: string | null;
  weight_grams: number;
  extra_json: string | Record<string, unknown> | null;
  image_is_data_url?: boolean | number;
  image_version?: number | string;
}

export interface DbProduct {
  id: string;
  name: string;
  sku: string;
  category: ShopCategory;
  price: number;
  stock: number;
  description: string;
  image: string;
  rating: number;
  badge?: string;
  featured?: boolean;
  cartPrice?: number;
  cartSubtitle?: string;
  weightGrams: number;
  images?: string[];
  longDescription?: string;
  reviewCount?: number;
  sizes?: string[];
  colors?: { id: string; hex: string; label: string }[];
}

function parseExtra(extra: ProductRow["extra_json"]) {
  if (!extra) return {};
  if (typeof extra === "string") {
    try {
      return JSON.parse(extra) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return extra;
}

export function mapProductRow(row: ProductRow): DbProduct {
  const extra = parseExtra(row.extra_json);
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    category: normalizeShopCategory(row.category),
    price: Number(row.price),
    stock: row.stock,
    description: row.description,
    image: row.image,
    rating: Number(row.rating),
    badge: row.badge ?? undefined,
    featured: Boolean(row.featured),
    cartPrice: row.cart_price != null ? Number(row.cart_price) : undefined,
    cartSubtitle: row.cart_subtitle ?? undefined,
    weightGrams: Number(row.weight_grams) || DEFAULT_PRODUCT_WEIGHT_GRAMS,
    images: extra.images as string[] | undefined,
    longDescription: extra.longDescription as string | undefined,
    reviewCount: extra.reviewCount as number | undefined,
    sizes: extra.sizes as string[] | undefined,
    colors: extra.colors as DbProduct["colors"],
  };
}

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function normalizeProductSku(sku: string) {
  return sku.replace(/^VK-/i, "RP-");
}

type ProductInput = {
  id?: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  description: string;
  image: string;
  images?: string[];
  rating?: number;
  badge?: string;
  featured?: boolean;
  cartPrice?: number;
  cartSubtitle?: string;
  weightGrams: number;
};

function validateProductWeight(weightGrams: number) {
  if (
    !Number.isSafeInteger(weightGrams) ||
    weightGrams < 1 ||
    weightGrams > MAX_PRODUCT_WEIGHT_GRAMS
  ) {
    throw new Error("Enter a product weight between 1 g and 1,000,000 g.");
  }
}

function validateProductImages(images: string[] | undefined) {
  if (images === undefined) return;
  if (
    !Array.isArray(images) ||
    images.length > 5 ||
    images.some(
      (image) =>
        typeof image !== "string" ||
        image.length > 900_000 ||
        !/^data:image\/(?:jpeg|png|webp);base64,/i.test(image),
    )
  ) {
    throw new Error("Upload up to 5 valid product gallery images.");
  }
}

export const listProducts = createServerFn({ method: "GET" }).handler(
  async () => {
    const rows = await query<ProductRow>(
      "SELECT * FROM products ORDER BY created_at DESC",
    );
    return rows.map(mapProductRow);
  },
);

export const getInventorySummary = createServerFn({ method: "GET" }).handler(
  async () => {
    const totals = await queryOne<{
      productCount: number;
      totalStock: number;
      inventoryValue: number;
    }>(
      `SELECT
      COUNT(*) AS productCount,
      COALESCE(SUM(stock), 0) AS totalStock,
      COALESCE(SUM(price * stock), 0) AS inventoryValue
    FROM products`,
    );
    const lowStockProducts = await query<{
      id: string;
      name: string;
      stock: number;
    }>(
      "SELECT id, name, stock FROM products WHERE stock > 0 AND stock <= 5 ORDER BY stock, name LIMIT 5",
    );
    const outOfStockProducts = await query<{
      id: string;
      name: string;
      stock: number;
    }>(
      "SELECT id, name, stock FROM products WHERE stock = 0 ORDER BY name LIMIT 5",
    );

    return {
      productCount: Number(totals?.productCount ?? 0),
      totalStock: Number(totals?.totalStock ?? 0),
      inventoryValue: Number(totals?.inventoryValue ?? 0),
      lowStockProducts,
      outOfStockProducts,
    };
  },
);

export const listShopProducts = createServerFn({ method: "GET" })
  .validator((data: ShopProductsRequest) => {
    if (
      !Number.isSafeInteger(data.page) ||
      data.page < 1 ||
      !Number.isSafeInteger(data.pageSize) ||
      data.pageSize < 1 ||
      data.pageSize > 24
    ) {
      throw new Error("Invalid product page request.");
    }
    return data;
  })
  .handler(async ({ data }) => {
    const rows = await query<ProductRow>(
      `SELECT
        id, name, sku, category, price, stock, description,
        CASE WHEN image LIKE 'data:image/%' THEN '' ELSE image END AS image,
        image LIKE 'data:image/%' AS image_is_data_url,
        UNIX_TIMESTAMP(updated_at) AS image_version,
        rating,
        badge, featured, cart_price, cart_subtitle, weight_grams,
        JSON_REMOVE(extra_json, '$.images') AS extra_json
      FROM products
      ORDER BY created_at DESC`,
    );
    let products = rows
      .map((row) => ({
        ...mapProductRow(row),
        imageIsDataUrl: Boolean(row.image_is_data_url),
        imageVersion: row.image_version,
      }))
      .filter((product) => !isTestOnlyProduct(product));
    const categories = [
      ...new Set(products.map((product) => product.category)),
    ];

    if (data.excludeProductId) {
      products = products.filter(
        (product) => product.id !== data.excludeProductId,
      );
    }
    if (data.featuredOnly !== undefined) {
      products = products.filter(
        (product) => product.featured === data.featuredOnly,
      );
    }
    const filteredIds = new Set(
      filterShopProducts(products, data.filters ?? emptyShopFilters).map(
        (product) => product.id,
      ),
    );
    products = products.filter((product) => filteredIds.has(product.id));

    const searchQuery = data.query?.trim() ?? "";
    if (searchQuery) {
      const matchingIds = new Set(
        searchShopProducts(products, searchQuery, products.length).map(
          (product) => product.id,
        ),
      );
      products = products.filter((product) => matchingIds.has(product.id));
    }

    switch (data.sortBy ?? "Featured") {
      case "Price: Low to High":
        products.sort((a, b) => a.price - b.price);
        break;
      case "Price: High to Low":
        products.sort((a, b) => b.price - a.price);
        break;
      case "Newest":
        products.sort((a, b) => (b.badge ? -1 : 1) - (a.badge ? -1 : 1));
        break;
      default:
        products.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    }

    const total = products.length;
    const start = (data.page - 1) * data.pageSize;
    const pageProducts = products.slice(start, start + data.pageSize);
    return {
      products: pageProducts.map(
        ({ imageIsDataUrl, imageVersion, ...product }) => ({
          ...product,
          image: imageIsDataUrl
            ? `/api/product-image/${encodeURIComponent(product.id)}?v=${encodeURIComponent(String(imageVersion ?? 0))}`
            : product.image,
        }),
      ),
      total,
      categories,
    };
  });

export const getProductById = createServerFn({ method: "GET" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const row = await queryOne<ProductRow>(
      "SELECT * FROM products WHERE id = ?",
      [data.id],
    );
    return row ? mapProductRow(row) : null;
  });

export const createProduct = createServerFn({ method: "POST" })
  .validator((data: ProductInput) => data)
  .handler(async ({ data }) => {
    validateProductWeight(data.weightGrams);
    validateProductImages(data.images);
    const id = data.id ?? slugify(data.name);
    const extra = JSON.stringify(
      data.images?.length ? { images: data.images } : {},
    );

    await execute(
      `INSERT INTO products (
        id, name, sku, category, price, stock, description, image, rating,
        badge, featured, cart_price, cart_subtitle, weight_grams, extra_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.name,
        normalizeProductSku(data.sku),
        normalizeShopCategory(data.category),
        data.price,
        data.stock,
        data.description,
        data.image,
        data.rating ?? 4.5,
        data.badge ?? null,
        data.featured ?? false,
        data.cartPrice ?? data.price,
        data.cartSubtitle ?? null,
        data.weightGrams,
        extra,
      ],
    );

    const row = await queryOne<ProductRow>(
      "SELECT * FROM products WHERE id = ?",
      [id],
    );
    if (!row) throw new Error("Failed to create product.");
    return mapProductRow(row);
  });

export const updateProductById = createServerFn({ method: "POST" })
  .validator((data: { id: string; patch: Partial<ProductInput> }) => data)
  .handler(async ({ data }) => {
    const existing = await queryOne<ProductRow>(
      "SELECT * FROM products WHERE id = ?",
      [data.id],
    );
    if (!existing) throw new Error("Product not found.");

    const patch = data.patch;
    const weightGrams = patch.weightGrams ?? existing.weight_grams;
    validateProductWeight(weightGrams);
    validateProductImages(patch.images);
    const extra = parseExtra(existing.extra_json);
    const nextExtra = {
      ...extra,
      ...(patch.images !== undefined ? { images: patch.images } : {}),
    };
    await execute(
      `UPDATE products SET
        name = ?, sku = ?, category = ?, price = ?, stock = ?,
        description = ?, image = ?, rating = ?, badge = ?, featured = ?,
        cart_price = ?, cart_subtitle = ?, weight_grams = ?, extra_json = ?
      WHERE id = ?`,
      [
        patch.name ?? existing.name,
        normalizeProductSku(patch.sku ?? existing.sku),
        patch.category != null
          ? normalizeShopCategory(patch.category)
          : existing.category,
        patch.price ?? existing.price,
        patch.stock ?? existing.stock,
        patch.description ?? existing.description,
        patch.image ?? existing.image,
        patch.rating ?? existing.rating,
        patch.badge ?? existing.badge,
        patch.featured ?? existing.featured,
        patch.cartPrice ??
          (patch.price !== undefined ? patch.price : existing.cart_price),
        patch.cartSubtitle ?? existing.cart_subtitle,
        weightGrams,
        JSON.stringify(nextExtra),
        data.id,
      ],
    );

    const row = await queryOne<ProductRow>(
      "SELECT * FROM products WHERE id = ?",
      [data.id],
    );
    if (!row) throw new Error("Product not found.");
    return mapProductRow(row);
  });

export const deleteProductById = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await execute("DELETE FROM products WHERE id = ?", [data.id]);
    return { ok: true };
  });

export const adjustProductStock = createServerFn({ method: "POST" })
  .validator((data: { id: string; delta: number }) => data)
  .handler(async ({ data }) => {
    await execute(
      "UPDATE products SET stock = GREATEST(0, stock + ?) WHERE id = ?",
      [data.delta, data.id],
    );
    const row = await queryOne<ProductRow>(
      "SELECT * FROM products WHERE id = ?",
      [data.id],
    );
    if (!row) throw new Error("Product not found.");
    return mapProductRow(row);
  });
