import { Link } from "@tanstack/react-router";
import { Heart, Star } from "lucide-react";

import { Price } from "@/components/Price";
import { useCart } from "@/lib/cart";
import type { ShopProduct } from "@/lib/site-data";
import { cn } from "@/lib/utils";

export function ShopProductCard({ product }: { product: ShopProduct }) {
  const { addItem, openCart } = useCart();

  const handleAddToBag = () => {
    addItem(product, {
      size: "default",
      colorId: "default",
      subtitle: product.description,
      linePrice: product.price,
    });
    openCart();
  };

  return (
    <article className="group flex h-full flex-col">
      <Link to="/shop/$productId" params={{ productId: product.id }} className="block shrink-0">
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-image-tint">
          <img
            src={product.image}
            alt={product.name}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            loading="lazy"
          />
          <span
            className="absolute right-2 top-2 flex size-8 sm:right-3 sm:top-3 sm:size-9 items-center justify-center rounded-full bg-white/90 text-burgundy shadow-sm"
            aria-hidden
          >
            <Heart className="size-4" />
          </span>
          {product.badge && (
            <span className="absolute bottom-2 left-2 max-w-[60%] truncate rounded-md bg-blush-card px-2 py-1 text-[9px] sm:bottom-3 sm:left-3 sm:px-2.5 sm:text-[10px] font-bold uppercase tracking-wider text-burgundy">
              {product.badge}
            </span>
          )}
          <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[11px] sm:bottom-3 sm:right-3 sm:text-xs font-medium shadow-sm">
            <Star className="size-3 fill-burgundy text-burgundy" />
            {product.rating.toFixed(1)}
          </div>
        </div>
      </Link>
      <div className="mt-3 flex flex-1 flex-col sm:mt-4">
        <Link
          to="/shop/$productId"
          params={{ productId: product.id }}
          className="font-serif text-base leading-snug text-foreground line-clamp-2 hover:text-burgundy sm:text-lg"
        >
          {product.name}
        </Link>
        <p className="mb-3 mt-1 sm:mb-0">
          <Price amount={product.price} className="text-sm font-semibold sm:text-base" />
        </p>
        <p className="mt-2 line-clamp-2 hidden text-sm leading-relaxed text-muted-foreground sm:block">
          {product.description}
        </p>
        <button
          type="button"
          onClick={handleAddToBag}
          className={cn(
            "mt-auto flex h-10 w-full shrink-0 items-center justify-center rounded-lg text-[10px] font-bold uppercase tracking-[0.12em] sm:mt-4 sm:h-11 sm:text-xs sm:tracking-[0.15em] transition-opacity hover:opacity-90",
            product.featured
              ? "bg-plum text-white"
              : "box-border border-2 border-burgundy bg-transparent text-burgundy",
          )}
        >
          Add to Bag
        </button>
      </div>
    </article>
  );
}
