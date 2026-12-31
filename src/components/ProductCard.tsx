import { Link } from "@tanstack/react-router";

import type { Product, ShopProduct } from "@/lib/site-data";
import { Price } from "@/components/Price";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
}

function toShopProduct(product: Product): ShopProduct {
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    rating: 4.5,
    description: product.description,
    image: product.image,
    category: "Bracelets",
    featured: product.featured,
  };
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem, openCart } = useCart();
  const isFeatured = product.featured;

  const handleAddToBag = () => {
    addItem(toShopProduct(product), {
      size: "default",
      colorId: "default",
      subtitle: product.description,
      linePrice: product.price,
    });
    openCart();
  };

  return (
    <article className="group flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm">
      <Link
        to="/shop/$productId"
        params={{ productId: product.id }}
        className="relative block aspect-[4/5] shrink-0 overflow-hidden bg-image-tint"
      >
        <img
          src={product.image}
          alt={product.name}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          loading="lazy"
        />
        {product.limitedEdition && (
          <span
            className="absolute left-3 top-3 rounded-full bg-plum px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white"
          >
            Limited Edition
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col bg-blush-card px-3 py-3 sm:min-h-[11rem] sm:px-4 sm:py-5 md:min-h-[12rem] md:px-5 md:py-6">
        <div className="flex flex-1 flex-col">
          <Link
            to="/shop/$productId"
            params={{ productId: product.id }}
            className="flex flex-1 flex-col hover:opacity-90"
          >
            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
              <h3 className="font-serif text-base leading-tight text-burgundy line-clamp-2 sm:text-lg md:text-xl">
                {product.name}
              </h3>
              <Price amount={product.price} emphasis className="shrink-0 text-base sm:text-lg md:text-xl" />
            </div>
            <p className="mt-2 line-clamp-2 hidden text-sm text-muted-foreground sm:block">{product.description}</p>
          </Link>
        </div>
        <button
          type="button"
          onClick={handleAddToBag}
          className={cn(
            "mt-3 flex h-10 shrink-0 w-full items-center justify-center rounded-lg text-[10px] font-bold uppercase tracking-[0.12em] sm:mt-4 sm:h-11 sm:text-xs sm:tracking-[0.15em] transition-opacity hover:opacity-90",
            isFeatured
              ? "bg-plum text-white"
              : "border-2 border-burgundy bg-transparent text-burgundy box-border",
          )}
        >
          Add to Bag
        </button>
      </div>
    </article>
  );
}
