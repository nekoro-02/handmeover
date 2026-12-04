import type { ClothingCategory } from "@/types/database";

export function GarmentCategoryIcon({
  category,
  className = "h-12 w-12",
}: {
  category: ClothingCategory;
  className?: string;
}) {
  switch (category) {
    case "tops":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 14L10 22L15 33L21 29V50H43V29L49 33L54 22L42 14C40 18 36 20 32 20C28 20 24 18 22 14Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            fill="#FAF7F2"
          />
          <path d="M26 27H38M26 34H38" stroke="#D9381E" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "bottoms":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M20 12H44L47 52H36L32 28L28 52H17L20 12Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            fill="#FAF7F2"
          />
          <path d="M20 18H44M32 12V22" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "dresses":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 12L21 24L14 52H50L43 24L40 12C37 15 27 15 24 12Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            fill="#FAF7F2"
          />
          <path d="M21 26H43" stroke="#D9381E" strokeWidth="1.5" />
        </svg>
      );
    case "outerwear":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 12L10 20L13 42H20V52H44V42H51L54 20L42 12L32 22L22 12Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            fill="#FAF7F2"
          />
          <path d="M32 22V52" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="28" cy="32" r="1.5" fill="#D9381E" />
          <circle cx="28" cy="40" r="1.5" fill="#D9381E" />
        </svg>
      );
    case "shoes":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M14 44H52V37C52 33 44 32 37 26L30 16L18 22V38C15 39 14 41 14 44Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            fill="#FAF7F2"
          />
          <path d="M14 44H52V48H14V44Z" stroke="currentColor" strokeWidth="2" fill="#E4DDD1" />
        </svg>
      );
    case "accessories":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 22V18C24 13.5 27.5 10 32 10C36.5 10 40 13.5 40 18V22"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="16"
            y="22"
            width="32"
            height="30"
            rx="2"
            stroke="currentColor"
            strokeWidth="2"
            fill="#FAF7F2"
          />
          <circle cx="32" cy="37" r="4" stroke="#D9381E" strokeWidth="1.5" />
        </svg>
      );
  }
}
