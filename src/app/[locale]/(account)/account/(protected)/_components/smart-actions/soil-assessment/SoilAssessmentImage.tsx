"use client";
import Image from "next/image";
import { useState } from "react";
import { soilVisual } from "./soilAssessmentImages";

/** Catalog and historical image URLs share the same fixed frame and safe icon fallback. */
export default function SoilAssessmentImage({
  imageKey,
  imageUrl,
  className = "size-16",
  fit = "cover",
  sizes = "64px",
}: {
  imageKey: string;
  imageUrl?: string | null;
  className?: string;
  fit?: "cover" | "contain";
  sizes?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  if (imageUrl && imageUrl !== failed)
    return (
      <span
        aria-hidden="true"
        className={`relative shrink-0 overflow-hidden rounded-xl bg-gray-50 dark:bg-gray-800 ${className}`}
      >
        <Image
          src={imageUrl}
          alt=""
          fill
          unoptimized
          sizes={sizes}
          onError={() => setFailed(imageUrl)}
          className={fit === "contain" ? "object-contain" : "object-cover"}
        />
      </span>
    );
  const { icon: Icon, tone } = soilVisual(imageKey);
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-xl ${tone} ${className}`}
    >
      <Icon className="size-1/2" />
    </span>
  );
}
