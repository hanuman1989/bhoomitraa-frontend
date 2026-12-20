/** Shared gallery records; publication and verification stay in their feature contracts. */
export interface ProductImage {
  id: number;
  image_url: string;
  /** Not every gallery has alt text (seeds do not). */
  alt_text?: string | null;
  sort_order: number;
}
export type ProductGalleryItem =
  | { token: string; image: ProductImage }
  | { token: string; file: File; preview: string };
