import { createFileRoute } from "@tanstack/react-router";

import { queryOne } from "@/server/db";

export const Route = createFileRoute("/api/product-image/$productId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const product = await queryOne<{ image: string }>(
          "SELECT image FROM products WHERE id = ?",
          [params.productId],
        );
        if (!product)
          return new Response("Product image not found.", { status: 404 });

        const match = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]*)$/i.exec(
          product.image,
        );
        if (!match) {
          return new Response("Unsupported product image format.", {
            status: 415,
          });
        }

        const image = Buffer.from(match[2], "base64");
        return new Response(new Uint8Array(image), {
          headers: {
            "Content-Type": match[1],
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
