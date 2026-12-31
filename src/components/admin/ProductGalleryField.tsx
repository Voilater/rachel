import { Images, X } from "lucide-react";
import { useRef, useState } from "react";

import { fileToProductImage } from "@/lib/product-image";

const MAX_GALLERY_IMAGES = 5;

export function ProductGalleryField({
  images,
  onChange,
  onUploadingChange,
}: {
  images: string[];
  onChange: (images: string[]) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return;
    if (images.length + files.length > MAX_GALLERY_IMAGES) {
      setUploadError(
        `You can add up to ${MAX_GALLERY_IMAGES} additional images.`,
      );
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setUploadError(null);
    setUploading(true);
    onUploadingChange(true);
    try {
      const uploaded = await Promise.all(files.map(fileToProductImage));
      onChange([...images, ...uploaded]);
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Could not process selected images.",
      );
    } finally {
      setUploading(false);
      onUploadingChange(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(event) => handleFiles(Array.from(event.target.files ?? []))}
      />
      <button
        type="button"
        disabled={uploading || images.length >= MAX_GALLERY_IMAGES}
        onClick={() => fileRef.current?.click()}
        className="flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-burgundy hover:bg-blush-section disabled:opacity-50"
      >
        <Images className="size-4" />
        {uploading ? "Processing images…" : "Upload multiple images"}
      </button>
      <p className="text-xs text-muted-foreground">
        Add up to {MAX_GALLERY_IMAGES} extra gallery images. The product image
        above remains the cover.
      </p>
      {uploadError && (
        <p className="text-sm text-red-600" role="alert">
          {uploadError}
        </p>
      )}
      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {images.map((image, index) => (
            <li key={`${index}-${image.slice(0, 40)}`} className="relative">
              <img
                loading="lazy"
                decoding="async"
                src={image}
                alt={`Additional product image ${index + 1}`}
                className="aspect-square w-full rounded-lg border border-border object-cover"
              />
              <button
                type="button"
                onClick={() =>
                  onChange(
                    images.filter((_, imageIndex) => imageIndex !== index),
                  )
                }
                className="absolute -right-2 -top-2 rounded-full bg-white p-1 text-burgundy shadow"
                aria-label={`Remove additional image ${index + 1}`}
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
