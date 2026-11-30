import Image from "next/image";
import { soilVisual } from "./soilAssessmentImages";

/**
 * The picture for one option, the same in cards, banners, review and history.
 * Decorative: the option's label is always shown beside it, so a screen reader
 * names each choice once. A photo fills its box (`cover`), or shows whole with
 * the label printed on it (`contain`, used by option cards).
 */
export default function SoilAssessmentImage({
  imageKey,
  className = "size-16",
  fit = "cover",
  sizes = "64px",
}: {
  imageKey: string;
  className?: string;
  fit?: "cover" | "contain";
  /** The rendered width, so the browser downloads a small copy of the photo. */
  sizes?: string;
}) {
  const visual = soilVisual(imageKey);
  if ("src" in visual)
    return (
      <span
        aria-hidden="true"
        className={`relative shrink-0 overflow-hidden rounded-xl bg-gray-50 dark:bg-gray-800 ${className}`}
      >
        <Image
          src={visual.src}
          alt=""
          fill
          sizes={sizes}
          className={fit === "contain" ? "object-contain" : "object-cover"}
        />
      </span>
    );
  if ("swatch" in visual)
    return (
      <span
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center rounded-xl bg-gray-50 dark:bg-gray-800 ${className}`}
      >
        <span
          className={`size-3/5 rounded-full border border-gray-300 dark:border-gray-600 ${visual.swatch}`}
        />
      </span>
    );
  const Icon = visual.icon;
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-xl ${visual.tone} ${className}`}
    >
      <Icon className="size-1/2" />
    </span>
  );
}
