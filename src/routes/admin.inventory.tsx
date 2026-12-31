import { createFileRoute } from "@tanstack/react-router";
import { Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ProductImageField } from "@/components/admin/ProductImageField";
import { ProductGalleryField } from "@/components/admin/ProductGalleryField";
import { useInventory, type InventoryItem } from "@/lib/inventory-store";
import {
  DEFAULT_SHOP_CATEGORIES,
  generateSku,
  mergeShopCategories,
  type ShopCategory,
} from "@/lib/shop-categories";
import {
  DEFAULT_PRODUCT_WEIGHT_GRAMS,
  MAX_PRODUCT_WEIGHT_GRAMS,
} from "@/lib/order-totals";
import { formatPrice, siteConfig } from "@/lib/site-data";
import { addShopCategory, getShopCategoryOptions } from "@/server/categories";

export const Route = createFileRoute("/admin/inventory")({
  head: () => ({
    meta: [{ title: `Inventory — ${siteConfig.name} Admin` }],
  }),
  component: AdminInventoryPage,
});

type FormState = {
  name: string;
  sku: string;
  /** Dropdown value — may be "Custom" while typing a new label. */
  categorySelect: string;
  customCategory: string;
  price: string;
  stock: string;
  weightGrams: string;
  description: string;
  image: string;
  images: string[];
};

const emptyForm: FormState = {
  name: "",
  sku: "",
  categorySelect: "Bracelets",
  customCategory: "",
  price: "",
  stock: "10",
  weightGrams: String(DEFAULT_PRODUCT_WEIGHT_GRAMS),
  description: "",
  image: "/images/name-bracelet.png",
  images: [],
};

function isKnownCategory(value: string, options: string[]) {
  return options.some(
    (c) => c.toLowerCase() === value.toLowerCase() && c !== "Custom",
  );
}

function AdminInventoryPage() {
  const {
    products,
    total,
    page,
    pageCount,
    pageSize,
    showAll,
    search,
    skus,
    categories: productCategories,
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
  } = useInventory();

  const refreshOnEntry = useRef(ready);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [searchInput, setSearchInput] = useState(search);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [categories, setCategories] = useState<ShopCategory[]>([
    ...DEFAULT_SHOP_CATEGORIES,
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [imagesUploading, setImagesUploading] = useState(false);

  useEffect(() => {
    if (refreshOnEntry.current) void refresh();
  }, [refresh]);

  // Search on the server, a moment after typing stops.
  useEffect(() => {
    if (searchInput === search) return;
    const id = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(id);
  }, [searchInput, search, setSearch]);

  useEffect(() => {
    let cancelled = false;
    void getShopCategoryOptions()
      .then((rows) => {
        if (!cancelled) setCategories(rows);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [productCategories]);

  const categoryOptions = useMemo(
    () =>
      mergeShopCategories(
        DEFAULT_SHOP_CATEGORIES,
        categories,
        productCategories,
      ),
    [categories, productCategories],
  );

  const filtered = products;
  const firstShown = total === 0 ? 0 : showAll ? 1 : (page - 1) * pageSize + 1;
  const lastShown = showAll ? total : Math.min(page * pageSize, total);

  const runAction = async (action: () => Promise<void>) => {
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "That change could not be saved.",
      );
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = async (listed: InventoryItem) => {
    setActionError(null);
    setOpeningId(listed.id);
    let product: InventoryItem | null;
    try {
      product = await loadProduct(listed.id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not open this product.",
      );
      return;
    } finally {
      setOpeningId(null);
    }
    if (!product) {
      setActionError("This product no longer exists.");
      void refresh();
      return;
    }
    const known = isKnownCategory(product.category, categoryOptions);
    setEditingId(product.id);
    setForm({
      name: product.name,
      sku: product.sku,
      categorySelect: known ? product.category : "Custom",
      customCategory: known ? "" : product.category,
      price: String(product.price),
      stock: String(product.stock),
      weightGrams: String(product.weightGrams),
      description: product.description,
      image: product.image,
      images: (product.images ?? []).filter((image) => image !== product.image),
    });
    setFormError(null);
    setShowForm(true);
  };

  const resolveCategory = async (): Promise<string> => {
    if (form.categorySelect !== "Custom") {
      return form.categorySelect;
    }
    const label = form.customCategory.trim();
    if (!label) {
      throw new Error("Enter a name for the custom category.");
    }
    const next = await addShopCategory({ data: { category: label } });
    setCategories(next);
    return label;
  };

  const handleSave = async () => {
    const price = Number(form.price);
    const stock = Number(form.stock);
    const weightGrams = Number(form.weightGrams);
    if (
      !form.name.trim() ||
      !Number.isFinite(price) ||
      !Number.isFinite(stock) ||
      !form.image.trim()
    ) {
      setFormError("Name, price, stock, and image are required.");
      return;
    }
    if (
      !Number.isSafeInteger(weightGrams) ||
      weightGrams < 1 ||
      weightGrams > MAX_PRODUCT_WEIGHT_GRAMS
    ) {
      setFormError("Enter a product weight between 1 g and 1,000,000 g.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const category = await resolveCategory();
      const payload = {
        name: form.name.trim(),
        sku:
          form.sku.trim() ||
          generateSku(
            form.name.trim(),
            skus,
          ),
        category,
        price,
        stock,
        weightGrams,
        description: form.description.trim() || form.name.trim(),
        image: form.image.trim(),
        images: form.images,
        rating: 4.5,
      };

      if (editingId) {
        await updateProduct(editingId, payload);
      } else {
        await addProduct(payload);
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save product.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl text-burgundy md:text-3xl">
            Inventory
          </h1>
          <p className="mt-2 text-sm text-muted-foreground md:text-base">
            {search
              ? `${total} products match “${search}”`
              : `${total} products in catalog`}
          </p>
          {loading && (
            <p className="mt-1 text-sm text-muted-foreground" role="status">
              {products.length > 0
                ? "Refreshing inventory…"
                : "Loading inventory…"}
            </p>
          )}
          {error && (
            <p className="mt-1 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            className="flex w-full items-center justify-center rounded-lg border border-border px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground hover:bg-blush-section disabled:opacity-60 sm:w-auto"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-burgundy px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:opacity-90 sm:w-auto"
          >
            <Plus className="size-4" />
            Add Product
          </button>
        </div>
      </div>

      <input
        type="search"
        placeholder="Search by name or SKU…"
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        className="mt-6 w-full max-w-md rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
      />

      {actionError && (
        <p
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {ready && !loading && total === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          {search ? "No products match your search." : "No products yet."}
        </p>
      )}

      <div className="mt-6 space-y-4 md:hidden">
        {filtered.map((product) => (
          <article
            key={product.id}
            className="rounded-2xl border border-border bg-white p-4 shadow-sm"
          >
            <div className="flex gap-3">
              <img
                src={product.image}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-16 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground">{product.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {product.sku}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {product.category}
                </p>
                <p className="mt-2 font-semibold text-burgundy">
                  {formatPrice(product.price)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Weight: {product.weightGrams} g
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Stock
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() => adjustStock(product.id, -1))
                  }
                  className="rounded border border-border p-1 hover:bg-blush-section"
                  aria-label="Decrease stock"
                >
                  <Minus className="size-3" />
                </button>
                <span
                  className={
                    product.stock <= 5
                      ? "min-w-[2rem] text-center font-semibold text-burgundy"
                      : "min-w-[2rem] text-center font-medium"
                  }
                >
                  {product.stock}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() => adjustStock(product.id, 1))
                  }
                  className="rounded border border-border p-1 hover:bg-blush-section"
                  aria-label="Increase stock"
                >
                  <Plus className="size-3" />
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void openEdit(product)}
                  disabled={openingId !== null}
                  className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-blush-section hover:text-burgundy"
                  aria-label={openingId === product.id ? "Opening…" : "Edit"}
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete “${product.name}”? This cannot be undone.`,
                      )
                    ) {
                      void runAction(() => deleteProduct(product.id));
                    }
                  }}
                  className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                  aria-label="Delete"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-6 hidden overflow-x-auto rounded-2xl border border-border bg-white md:block">
        <table className="min-w-[820px] w-full text-left text-sm">
          <thead className="border-b border-border bg-blush-section/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Weight</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((product) => (
              <tr key={product.id} className="hover:bg-blush-section/30">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={product.image}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="size-10 rounded-lg object-cover"
                    />
                    <span className="font-medium">{product.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {product.sku}
                </td>
                <td className="px-4 py-3">{product.category}</td>
                <td className="px-4 py-3">{formatPrice(product.price)}</td>
                <td className="px-4 py-3">{product.weightGrams} g</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                    void runAction(() => adjustStock(product.id, -1))
                  }
                      className="rounded border border-border p-1 hover:bg-blush-section"
                      aria-label="Decrease stock"
                    >
                      <Minus className="size-3" />
                    </button>
                    <span
                      className={
                        product.stock <= 5
                          ? "font-semibold text-burgundy"
                          : "font-medium"
                      }
                    >
                      {product.stock}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                    void runAction(() => adjustStock(product.id, 1))
                  }
                      className="rounded border border-border p-1 hover:bg-blush-section"
                      aria-label="Increase stock"
                    >
                      <Plus className="size-3" />
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => void openEdit(product)}
                  disabled={openingId !== null}
                      className="rounded-lg p-2 text-muted-foreground hover:bg-blush-section hover:text-burgundy"
                      aria-label={openingId === product.id ? "Opening…" : "Edit"}
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                    if (
                      window.confirm(
                        `Delete “${product.name}”? This cannot be undone.`,
                      )
                    ) {
                      void runAction(() => deleteProduct(product.id));
                    }
                  }}
                      className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                      aria-label="Delete"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > 0 && (
        <nav
          aria-label="Inventory pages"
          className="mt-6 flex flex-col items-center justify-between gap-3 sm:flex-row"
        >
          <p className="text-sm text-muted-foreground" role="status">
            Showing {firstShown}–{lastShown} of {total}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!showAll && pageCount > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1 || loading}
                  className="rounded-lg border border-border px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-blush-section disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="px-2 text-sm text-muted-foreground">
                  Page {page} of {pageCount}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(page + 1)}
                  disabled={page >= pageCount || loading}
                  className="rounded-lg border border-border px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-blush-section disabled:opacity-40"
                >
                  Next
                </button>
              </>
            )}
            {(showAll || pageCount > 1) && (
              <button
                type="button"
                onClick={() => setShowAll(!showAll)}
                disabled={loading}
                className="rounded-lg bg-burgundy px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-60"
              >
                {showAll ? `Show ${pageSize} per page` : `Show all ${total}`}
              </button>
            )}
          </div>
        </nav>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowForm(false)}
            aria-label="Close"
            disabled={imagesUploading}
          />
          <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="font-serif text-xl text-burgundy">
                {editingId ? "Edit Product" : "Add Product"}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close"
                disabled={imagesUploading}
              >
                <X className="size-5 text-muted-foreground" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-5 py-5">
              <input
                placeholder="Product name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-foreground">
                    SKU
                  </span>
                  <input
                    placeholder="Auto or custom code"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-foreground">
                    Category
                  </span>
                  <select
                    value={form.categorySelect}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        categorySelect: e.target.value,
                        customCategory:
                          e.target.value === "Custom"
                            ? form.customCategory
                            : "",
                      })
                    }
                    className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {form.categorySelect === "Custom" && (
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-foreground">
                    Custom category name
                  </span>
                  <input
                    autoFocus
                    placeholder="e.g. Anklets, Anti tarnish spray"
                    value={form.customCategory}
                    onChange={(e) =>
                      setForm({ ...form, customCategory: e.target.value })
                    }
                    className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
                  />
                  <span className="mt-1 block text-xs text-muted-foreground">
                    This name is saved and will appear in the category list next
                    time.
                  </span>
                </label>
              )}

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {formError}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="number"
                  placeholder="Price (INR)"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
                />
                <input
                  type="number"
                  placeholder="Stock"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className="rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
                />
              </div>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-foreground">
                  Product weight (grams)
                </span>
                <input
                  type="number"
                  min={1}
                  max={MAX_PRODUCT_WEIGHT_GRAMS}
                  step={1}
                  required
                  value={form.weightGrams}
                  onChange={(e) =>
                    setForm({ ...form, weightGrams: e.target.value })
                  }
                  className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  Used to calculate courier charges. Existing products start at
                  an estimated 100 g; update to the packed item weight.
                </span>
              </label>
              <textarea
                placeholder="Description"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="w-full resize-none rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-burgundy/20"
              />
              <div>
                <p className="text-sm font-medium">Product image</p>
                <div className="mt-2">
                  <ProductImageField
                    value={form.image}
                    onChange={(image) => setForm({ ...form, image })}
                  />
                </div>
              </div>
              <div>
                <p className="text-sm font-medium">Additional product images</p>
                <div className="mt-2">
                  <ProductGalleryField
                    images={form.images}
                    onChange={(images) =>
                      setForm((current) => ({ ...current, images }))
                    }
                    onUploadingChange={setImagesUploading}
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-border px-5 py-4">
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || imagesUploading}
                className="w-full rounded-lg bg-burgundy py-3 text-sm font-bold uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-60"
              >
                {saving
                  ? "Saving…"
                  : editingId
                    ? "Save Changes"
                    : "Create Product"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
